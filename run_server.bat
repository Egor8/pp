@echo off
chcp 65001 >nul
cd /d "%~dp0"
py -m pip install -r requirements.txt -q
cd backend
py -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
pause
