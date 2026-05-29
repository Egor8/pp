from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

StatusType = Literal["new", "in_progress", "done"]
CategoryType = Literal["work", "personal", "study", "other"]


class TaskBase(BaseModel):
    title: str = Field(..., max_length=200)
    description: Optional[str] = ""
    status: StatusType = "new"
    priority: int = Field(3, ge=1, le=5)
    category: CategoryType = "other"
    due_date: Optional[date] = None

    @field_validator("title")
    @classmethod
    def title_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Название не может быть пустым")
        return v.strip()


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=200)
    description: Optional[str] = None
    status: Optional[StatusType] = None
    priority: Optional[int] = Field(None, ge=1, le=5)
    category: Optional[CategoryType] = None
    due_date: Optional[date] = None


class TaskResponse(TaskBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


class TaskListResponse(BaseModel):
    items: list[TaskResponse]
    total: int
    page: int
    per_page: int
    pages: int
