from sqlalchemy import Column, Integer, String, JSON, DateTime, ForeignKey
from sqlalchemy.orm import relationship
import datetime
from database import Base

class Link(Base):
    __tablename__ = "links"

    id = Column(Integer, primary_key=True, index=True)
    url = Column(String, index=True)
    title = Column(String)
    platform = Column(String)
    data = Column(JSON)
    status = Column(String, default="done") # unprocessed, processing, done, error
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    logs = relationship("AgentLog", back_populates="link")

class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(Integer, primary_key=True, index=True)
    link_id = Column(Integer, ForeignKey("links.id"))
    step = Column(String)
    action = Column(String)
    result = Column(String)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    link = relationship("Link", back_populates="logs")
