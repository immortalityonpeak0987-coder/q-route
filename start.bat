@echo off
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Creating virtual environment ^(.venv^)...
    python -m venv .venv
    echo Installing backend dependencies...
    .venv\Scripts\pip.exe install -r backend\requirements.txt
)

if not exist "frontend\node_modules" (
    echo Installing frontend dependencies...
    pushd frontend
    call npm install
    popd
)

start "Q-Route Backend" cmd /k ".venv\Scripts\uvicorn.exe main:app --app-dir backend --reload --port 8000"
start "Q-Route Frontend" cmd /k "cd frontend && npm run dev"
timeout /t 4 >nul
start http://localhost:5173
