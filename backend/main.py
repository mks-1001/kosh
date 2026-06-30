from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks, File, UploadFile, Header, Request
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy.orm import Session
from typing import List
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
import models, schemas
from database import engine, get_db
import agent
import os
import requests
import json
from auth import router as auth_router

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Kosh Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(
    SessionMiddleware,
    secret_key=os.getenv("SECRET_KEY", "fallback-secret-key-12345"),
    max_age=14 * 24 * 60 * 60  # 14 days
)

app.include_router(auth_router, prefix="/auth")

@app.post("/links", response_model=schemas.LinkResponse)
def create_link(link: schemas.LinkCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    db_link = models.Link(
        url=link.url,
        title=link.title,
        platform=link.platform,
        data=link.data,
        status=link.status
    )
    db.add(db_link)
    db.commit()
    db.refresh(db_link)

    if db_link.status == "unprocessed" and db_link.platform.lower() in ["youtube", "instagram"]:
        background_tasks.add_task(agent.run_agent_loop, db_link.id)
    
    return db_link

@app.get("/links", response_model=List[schemas.LinkResponse])
def get_links(db: Session = Depends(get_db)):
    return db.query(models.Link).order_by(models.Link.created_at.desc()).all()

@app.put("/links/{link_id}", response_model=schemas.LinkResponse)
def update_link(link_id: int, link: schemas.LinkCreate, db: Session = Depends(get_db)):
    db_link = db.query(models.Link).filter(models.Link.id == link_id).first()
    if db_link is None:
        raise HTTPException(status_code=404, detail="Link not found")
    
    for key, value in link.model_dump().items():
        setattr(db_link, key, value)
        
    db.commit()
    db.refresh(db_link)
    return db_link

@app.delete("/links/{link_id}")
def delete_link(link_id: int, db: Session = Depends(get_db)):
    db_link = db.query(models.Link).filter(models.Link.id == link_id).first()
    if db_link is None:
        raise HTTPException(status_code=404, detail="Link not found")
    
    db.query(models.AgentLog).filter(models.AgentLog.link_id == link_id).delete()
    db.delete(db_link)
    db.commit()
    return {"message": "deleted"}

@app.get("/links/{link_id}/logs", response_model=List[schemas.AgentLogResponse])
def get_link_logs(link_id: int, db: Session = Depends(get_db)):
    return db.query(models.AgentLog).filter(models.AgentLog.link_id == link_id).order_by(models.AgentLog.timestamp.asc()).all()

# --- Google Drive Sync ---
FILE_NAME = 'kosh_backup.json'

def get_drive_file_id(token: str):
    url = f"https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='{FILE_NAME}'&fields=files(id, name)"
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get(url, headers=headers)
    if resp.status_code == 200:
        data = resp.json()
        if data.get("files"):
            return data["files"][0]["id"]
    return None

def import_json_data(drive_data: list, db: Session):
    for item in drive_data:
        url = item.get("url")
        if not url:
            continue
            
        existing_link = db.query(models.Link).filter(models.Link.url == url).first()
        if existing_link:
            # AI Merge
            merged_data = agent.merge_links(existing_link.data or {}, item)
            existing_link.data = merged_data
            existing_link.title = merged_data.get("title", existing_link.title)
            existing_link.status = merged_data.get("status", existing_link.status)
        else:
            db_link = models.Link(
                url=url,
                title=item.get("title", ""),
                platform=item.get("source", "general"),
                status=item.get("status", "done"),
                data=item
            )
            db.add(db_link)
    db.commit()

@app.post("/drive/pull")
def pull_from_drive(request: Request, db: Session = Depends(get_db)):
    token = request.session.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated with Google")
    
    file_id = get_drive_file_id(token)
    if not file_id:
        return {"status": "error", "message": "No backup found in Google Drive"}
        
    url = f"https://www.googleapis.com/drive/v3/files/{file_id}?alt=media"
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get(url, headers=headers)
    if resp.status_code != 200:
        raise HTTPException(status_code=400, detail="Failed to download backup")
        
    drive_data = resp.json()
    if not isinstance(drive_data, list):
        raise HTTPException(status_code=400, detail="Invalid backup format")
        
    import_json_data(drive_data, db)
    return {"status": "success", "message": "Pulled from Google Drive and DB updated"}

@app.post("/drive/upload")
async def upload_db(file: UploadFile = File(...), db: Session = Depends(get_db)):
    contents = await file.read()
    try:
        drive_data = json.loads(contents)
        if not isinstance(drive_data, list):
            raise ValueError("Root must be a JSON array")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON file: {e}")
        
    import_json_data(drive_data, db)
    return {"status": "success", "message": "Database uploaded and merged successfully"}

def get_db_json_payload(db: Session):
    links = db.query(models.Link).all()
    payload = []
    for link in links:
        item = {
            "id": link.id,
            "url": link.url,
            "title": link.title,
            "source": link.platform,
            "status": link.status
        }
        if link.data:
            item.update(link.data)
        payload.append(item)
    return payload

@app.get("/drive/download")
def download_db(db: Session = Depends(get_db)):
    payload = get_db_json_payload(db)
    return JSONResponse(content=payload, headers={
        "Content-Disposition": f"attachment; filename={FILE_NAME}"
    })

@app.post("/drive/push")
def push_to_drive(request: Request, db: Session = Depends(get_db)):
    token = request.session.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated with Google")
    
    payload = get_db_json_payload(db)
    file_id = get_drive_file_id(token)
    headers = {"Authorization": f"Bearer {token}"}
    
    if file_id:
        url = f"https://www.googleapis.com/upload/drive/v3/files/{file_id}?uploadType=media"
        headers["Content-Type"] = "application/json"
        resp = requests.patch(url, headers=headers, json=payload)
    else:
        url = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart"
        metadata = {"name": FILE_NAME, "parents": ["appDataFolder"]}
        files = {
            "metadata": ("metadata", json.dumps(metadata), "application/json; charset=UTF-8"),
            "file": (FILE_NAME, json.dumps(payload), "application/json; charset=UTF-8")
        }
        resp = requests.post(url, headers=headers, files=files)
        
    if resp.status_code in (200, 201):
        return {"status": "success", "message": "Pushed to Google Drive"}
    else:
        raise HTTPException(status_code=400, detail=f"Failed to push: {resp.text}")

@app.delete("/clear")
def clear_db(db: Session = Depends(get_db)):
    db.query(models.AgentLog).delete()
    db.query(models.Link).delete()
    db.commit()
    return {"status": "success", "message": "Database cleared"}
