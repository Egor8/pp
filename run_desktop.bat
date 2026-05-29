@echo off
chcp 65001 >nul
cd /d "%~dp0"
py -m pip install -r requirements.txt -q
set TASK_API=http://127.0.0.1:8000/api/tasks
py desktop\main.py
pause
