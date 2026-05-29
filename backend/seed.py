from datetime import date, datetime, timedelta

from database import SessionLocal
from models import Task

SAMPLE = [
    {
        "title": "Подготовить квартальный отчёт",
        "description": "Собрать данные по отделам и согласовать с руководством.",
        "status": "in_progress",
        "priority": 5,
        "category": "work",
        "due_date": date.today() + timedelta(days=2),
    },
    {
        "title": "Обновить документацию API",
        "description": "Описать эндпоинты TaskManager для внутренних разработчиков.",
        "status": "new",
        "priority": 3,
        "category": "work",
        "due_date": date.today() + timedelta(days=7),
    },
    {
        "title": "Курс по Python",
        "description": "Пройти модуль по FastAPI и SQLAlchemy.",
        "status": "new",
        "priority": 2,
        "category": "study",
        "due_date": date.today() + timedelta(days=14),
    },
    {
        "title": "Записаться к врачу",
        "description": "Плановый осмотр.",
        "status": "done",
        "priority": 1,
        "category": "personal",
        "due_date": date.today() - timedelta(days=3),
    },
    {
        "title": "Проверить просроченные задачи",
        "description": "Демонстрация красной подсветки срока.",
        "status": "new",
        "priority": 4,
        "category": "other",
        "due_date": date.today() - timedelta(days=1),
    },
]


def seed_database():
    db = SessionLocal()
    try:
        if db.query(Task).count() > 0:
            return
        for i, data in enumerate(SAMPLE):
            task = Task(**data, created_at=datetime.utcnow() - timedelta(days=10 - i))
            db.add(task)
        db.commit()
    finally:
        db.close()
