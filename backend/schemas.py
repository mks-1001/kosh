from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import datetime

class LinkBase(BaseModel):
    url: str
    title: Optional[str] = None
    platform: str
    data: Optional[Dict[str, Any]] = None
    status: Optional[str] = "done"

class LinkCreate(LinkBase):
    pass

class LinkResponse(LinkBase):
    id: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class AgentLogBase(BaseModel):
    step: str
    action: str
    result: str

class AgentLogResponse(AgentLogBase):
    id: int
    link_id: int
    timestamp: datetime.datetime

    class Config:
        from_attributes = True
