from datetime import datetime, date

from sqlalchemy import Column, Date, DateTime, Integer, String, Text

from database import Base


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True, default="")
    status = Column(String(20), nullable=False, default="new")
    priority = Column(Integer, nullable=False, default=3)
    category = Column(String(20), nullable=False, default="other")
    due_date = Column(Date, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
