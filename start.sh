#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

if command -v python3 >/dev/null 2>&1; then
  PYTHON="python3"
elif command -v python >/dev/null 2>&1; then
  PYTHON="python"
else
  echo "Error: Python 3 is required but was not found on PATH." >&2
  exit 1
fi

if [ ! -x ".venv/bin/python" ]; then
  echo "Creating virtual environment (.venv)..."
  "$PYTHON" -m venv .venv
  echo "Installing backend dependencies..."
  .venv/bin/pip install -r backend/requirements.txt
fi

if [ -f "frontend/pnpm-lock.yaml" ] && command -v pnpm >/dev/null 2>&1; then
  PM="pnpm"
else
  PM="npm"
fi

if [ ! -d "frontend/node_modules" ]; then
  echo "Installing frontend dependencies using $PM..."
  (cd frontend && "$PM" install)
fi

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  trap - INT TERM EXIT
  if [ -n "$BACKEND_PID" ]; then
    pkill -P "$BACKEND_PID" 2>/dev/null || true
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
  if [ -n "$FRONTEND_PID" ]; then
    pkill -P "$FRONTEND_PID" 2>/dev/null || true
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

.venv/bin/uvicorn main:app --app-dir backend --reload --port 8000 &
BACKEND_PID=$!

(cd frontend && exec "$PM" run dev) &
FRONTEND_PID=$!

sleep 4
echo "Q-Route is running at http://localhost:5173"

if command -v open >/dev/null 2>&1; then
  open http://localhost:5173 >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open http://localhost:5173 >/dev/null 2>&1 || true
fi

wait
