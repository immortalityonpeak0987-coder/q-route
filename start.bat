@echo off
start "Q-Route Backend" cmd /k ".venv\Scripts\activate.bat && uvicorn main:app --app-dir backend --reload --port 8000"
start "Q-Route Frontend" cmd /k "cd frontend && npm run dev"
timeout /t 4 >nul
start http://localhost:5173