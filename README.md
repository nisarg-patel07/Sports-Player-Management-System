# Sports Player Management System

A simple full-stack app to manage players, teams, sports, coaches, and matches.

**Stack:** PostgreSQL · FastAPI · React (Vite)

## Setup

1. **Database**
   ```bash
   psql -U postgres -c "CREATE DATABASE sport_db;"
   psql -U postgres -d sport_db -f database/ddl.sql
   ```

2. **Backend**
   ```bash
   cd backend
   copy .env.example .env    # edit with your DB password
   pip install -r requirements.txt
   python -m uvicorn server:app --reload --port 8000
   ```
   Or double-click `backend/run.bat` on Windows.

3. **Frontend**
   ```bash
   cd frontend
   copy .env.example .env    # edit admin login if needed
   npm install
   npm run dev
   ```

4. Open **http://localhost:5173**

## Pages

- **Player Portal** — register as a player, browse the directory
- **Admin** — login required; manage all records (CRUD)

## Config

| File | Purpose |
|------|---------|
| `backend/.env` | **`DATABASE_URL`** for NeonDB, or `DB_*` vars for local PostgreSQL |
| `frontend/.env` | API URL, admin username & password |

API docs: **http://localhost:8000/docs**

Health check: **http://localhost:8000/api/health**
