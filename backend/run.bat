@echo off
echo Starting Sports Player Management API on http://127.0.0.1:8000
echo If port 8000 is busy, close the other terminal or run: taskkill /F /IM python.exe
python -m uvicorn server:app --reload --port 8000 --host 127.0.0.1
