import os
import requests
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import RedirectResponse
import urllib.parse
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
REDIRECT_URI = "http://localhost:8000/auth/callback"
FRONTEND_URL = "http://localhost:8080"

@router.get("/login")
def login():
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Missing GOOGLE_CLIENT_ID")
        
    scopes = [
        "openid",
        "email",
        "profile",
        "https://www.googleapis.com/auth/drive.appdata"
    ]
    
    auth_url = (
        "https://accounts.google.com/o/oauth2/v2/auth?"
        f"client_id={GOOGLE_CLIENT_ID}&"
        f"redirect_uri={urllib.parse.quote(REDIRECT_URI)}&"
        "response_type=code&"
        f"scope={urllib.parse.quote(' '.join(scopes))}&"
        "access_type=offline&"
        "prompt=consent"
    )
    return RedirectResponse(auth_url)

@router.get("/callback")
def callback(request: Request, code: str = None, error: str = None):
    if error:
        raise HTTPException(status_code=400, detail=f"OAuth Error: {error}")
    if not code:
        raise HTTPException(status_code=400, detail="Missing authorization code")
        
    token_url = "https://oauth2.googleapis.com/token"
    payload = {
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "code": code,
        "grant_type": "authorization_code",
        "redirect_uri": REDIRECT_URI
    }
    
    resp = requests.post(token_url, data=payload)
    if resp.status_code != 200:
        raise HTTPException(status_code=400, detail=f"Failed to fetch token: {resp.text}")
        
    token_data = resp.json()
    access_token = token_data.get("access_token")
    
    if not access_token:
        raise HTTPException(status_code=400, detail="Missing access token")
        
    user_info_resp = requests.get(
        "https://www.googleapis.com/oauth2/v3/userinfo", 
        headers={"Authorization": f"Bearer {access_token}"}
    )
    
    user_info = {}
    if user_info_resp.status_code == 200:
        user_info = user_info_resp.json()
    
    request.session["access_token"] = access_token
    request.session["user"] = user_info
    
    import json
    import base64
    user_payload = base64.urlsafe_b64encode(json.dumps(user_info).encode()).decode()
    return RedirectResponse(f"{FRONTEND_URL}?user_info={user_payload}")

@router.get("/me")
def get_me(request: Request):
    user = request.session.get("user")
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return {"user": user}

@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return {"status": "success"}
