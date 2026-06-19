import os
import shutil
import psycopg2
from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from datetime import date
from typing import Optional

from database import get_db
from schemas import (
    CoachCreate,
    CoachOut,
    CoachUpdate,
    EmailCreate,
    MatchCreate,
    MatchOut,
    MatchPlayerCreate,
    MatchPlayerOut,
    MatchPlayerUpdate,
    MatchUpdate,
    PlayerCreate,
    PlayerDetail,
    PlayerOut,
    PlayerTeamAssign,
    PlayerUpdate,
    SportCreate,
    SportOut,
    SportUpdate,
    TeamCreate,
    TeamOut,
    TeamPlayerOut,
    TeamUpdate,
    # New Schemas
    UserRegister,
    UserLogin,
    TokenResponse,
    UserOut,
    PlayerStatsCreate,
    PlayerStatsUpdate,
    PlayerStatsOut
)
from auth import (
    get_password_hash,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    RoleChecker
)

app = FastAPI(title="Sports Player Management API", version="1.0.0")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create static folder for uploads and mount it
os.makedirs("static/uploads", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

def db_error(exc: Exception):
    if isinstance(exc, psycopg2.errors.UniqueViolation):
        raise HTTPException(status_code=409, detail="Record already exists") from exc
    if isinstance(exc, psycopg2.errors.ForeignKeyViolation):
        raise HTTPException(status_code=400, detail="Invalid reference ID") from exc
    if isinstance(exc, psycopg2.errors.CheckViolation):
        raise HTTPException(status_code=400, detail="Invalid data for this record") from exc
    raise HTTPException(status_code=500, detail=str(exc)) from exc

# Role checking dependencies
admin_only = Depends(RoleChecker(["Admin"]))
admin_or_coach = Depends(RoleChecker(["Admin", "Coach"]))
any_user = Depends(get_current_user)

@app.get("/")
def root():
    return {"message": "Sports Player Management API", "docs": "/docs"}

@app.get("/api/health")
def health_check():
    """Quick check that API and database are working."""
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT 1")
    return {"status": "ok", "database": "connected"}

# ===================== AUTHENTICATION =====================

class RefreshRequest(BaseModel):
    refresh_token: str

@app.post("/api/auth/register", status_code=201)
def register(data: UserRegister):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            
            # Check if user already exists
            cur.execute("SELECT 1 FROM users WHERE username = %s", (data.username,))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Username is already taken")
            
            # If role is Player, we require player details or we create a player record
            player_id = None
            if data.role == "Player":
                if not data.player_id or not data.name or not data.age:
                    raise HTTPException(
                        status_code=400, 
                        detail="Player ID, name, and age are required for Player registration"
                    )
                
                # Check if player_id already exists
                cur.execute("SELECT 1 FROM player WHERE player_id = %s", (data.player_id,))
                if cur.fetchone():
                    raise HTTPException(status_code=400, detail="Player ID is already registered")
                
                # Insert player
                cur.execute(
                    """
                    INSERT INTO player (player_id, name, age, phone)
                    VALUES (%s, %s, %s, %s)
                    """,
                    (data.player_id, data.name, data.age, data.phone),
                )
                player_id = data.player_id
                
                # Insert player email if provided
                if data.email:
                    cur.execute(
                        "INSERT INTO player_email (player_id, email) VALUES (%s, %s)",
                        (player_id, data.email),
                    )
                
                # Insert player sport if provided
                if data.sports_id:
                    cur.execute(
                        "INSERT INTO player_sports (player_id, sports_id) VALUES (%s, %s)",
                        (player_id, data.sports_id),
                    )
                
                # Initialize empty stats for the new player
                cur.execute(
                    """
                    INSERT INTO player_stats (player_id, matches_played, goals, assists, runs, wickets, strike_rate, average, yellow_cards, red_cards)
                    VALUES (%s, 0, 0, 0, 0, 0, 0.0, 0.0, 0, 0)
                    """,
                    (player_id,)
                )

            # Hash password
            password_hash = get_password_hash(data.password)
            
            # Insert user
            cur.execute(
                """
                INSERT INTO users (username, password_hash, role, player_id)
                VALUES (%s, %s, %s, %s)
                RETURNING id, username, role, player_id
                """,
                (data.username, password_hash, data.role, player_id),
            )
            user_row = cur.fetchone()
            
            conn.commit()
            return {"message": "Registration successful", "user": dict(user_row)}
            
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.post("/api/auth/login", response_model=TokenResponse)
def login(data: UserLogin):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT id, username, password_hash, role, player_id FROM users WHERE username = %s",
            (data.username,)
        )
        user = cur.fetchone()
        
        if not user or not verify_password(data.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
            
        access_token = create_access_token(data={"sub": user["username"], "role": user["role"]})
        refresh_token = create_refresh_token(data={"sub": user["username"], "role": user["role"]})
        
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "role": user["role"],
            "username": user["username"],
            "player_id": user["player_id"]
        }

@app.post("/api/auth/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest):
    payload = decode_token(data.refresh_token, "refresh")
    username = payload.get("sub")
    if not username:
        raise HTTPException(status_code=401, detail="Invalid refresh token payload")
        
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT username, role, player_id FROM users WHERE username = %s",
            (username,)
        )
        user = cur.fetchone()
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
            
        access_token = create_access_token(data={"sub": user["username"], "role": user["role"]})
        new_refresh_token = create_refresh_token(data={"sub": user["username"], "role": user["role"]})
        
        return {
            "access_token": access_token,
            "refresh_token": new_refresh_token,
            "role": user["role"],
            "username": user["username"],
            "player_id": user["player_id"]
        }

@app.post("/api/auth/logout")
def logout(current_user: dict = any_user):
    # Simply invalidate or return successful response. JWT is stateless.
    return {"message": f"Successfully logged out user {current_user['username']}"}

# ===================== SPORTS =====================

@app.get("/api/sports")
def list_sports(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1)
):
    offset = (page - 1) * limit
    with get_db() as conn:
        cur = conn.cursor()
        
        # Get count
        cur.execute("SELECT COUNT(*) FROM sports")
        total = cur.fetchone()["count"]
        
        # Get data
        cur.execute("SELECT sports_id, name FROM sports ORDER BY name LIMIT %s OFFSET %s", (limit, offset))
        data = cur.fetchall()
        return {"data": data, "total": total, "page": page, "limit": limit}

@app.get("/api/sports/{sports_id}", response_model=SportOut)
def get_sport(sports_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT sports_id, name FROM sports WHERE sports_id = %s", (sports_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Sport not found")
        return row

@app.post("/api/sports", response_model=SportOut, status_code=201)
def create_sport(data: SportCreate, current_user: dict = admin_only):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                "INSERT INTO sports (name) VALUES (%s) RETURNING sports_id, name",
                (data.name,),
            )
            return cur.fetchone()
    except Exception as exc:
        db_error(exc)

@app.put("/api/sports/{sports_id}", response_model=SportOut)
def update_sport(sports_id: int, data: SportUpdate, current_user: dict = admin_only):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE sports SET name = %s WHERE sports_id = %s RETURNING sports_id, name",
                (data.name, sports_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Sport not found")
            return row
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/sports/{sports_id}", status_code=204)
def delete_sport(sports_id: int, current_user: dict = admin_only):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM sports WHERE sports_id = %s RETURNING sports_id", (sports_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Sport not found")

# ===================== PLAYERS =====================

def _player_detail(cur, player_id: str) -> dict | None:
    cur.execute(
        "SELECT player_id, name, age, phone, image_url FROM player WHERE player_id = %s",
        (player_id,),
    )
    player = cur.fetchone()
    if not player:
        return None

    cur.execute(
        "SELECT email FROM player_email WHERE player_id = %s ORDER BY email",
        (player_id,),
    )
    emails = [r["email"] for r in cur.fetchall()]

    cur.execute(
        """
        SELECT s.sports_id, s.name
        FROM player_sports ps
        JOIN sports s ON ps.sports_id = s.sports_id
        WHERE ps.player_id = %s
        ORDER BY s.name
        """,
        (player_id,),
    )
    sports = cur.fetchall()

    cur.execute(
        """
        SELECT t.team_id, t.name, t.city
        FROM player_team pt
        JOIN team t ON pt.team_id = t.team_id
        WHERE pt.player_id = %s
        ORDER BY t.name
        """,
        (player_id,),
    )
    teams = cur.fetchall()

    # Load statistics
    cur.execute("SELECT * FROM player_stats WHERE player_id = %s", (player_id,))
    stats = cur.fetchone()

    return {
        **player,
        "emails": emails,
        "sports": sports,
        "teams": teams,
        "stats": dict(stats) if stats else None
    }

@app.get("/api/players")
def list_players(
    search: Optional[str] = Query(None),
    age_min: Optional[int] = Query(None, ge=1),
    age_max: Optional[int] = Query(None, ge=1),
    sport_id: Optional[int] = Query(None),
    team_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1)
):
    offset = (page - 1) * limit
    
    # Construct base SQL filtering query
    where_clauses = ["1=1"]
    params = []
    
    if search:
        search_term = f"%{search}%"
        where_clauses.append(
            "(p.name ILIKE %s OR p.player_id ILIKE %s OR s.name ILIKE %s OR t.name ILIKE %s)"
        )
        params.extend([search_term, search_term, search_term, search_term])
        
    if age_min:
        where_clauses.append("p.age >= %s")
        params.append(age_min)
        
    if age_max:
        where_clauses.append("p.age <= %s")
        params.append(age_max)
        
    if sport_id:
        where_clauses.append("ps.sports_id = %s")
        params.append(sport_id)
        
    if team_id:
        where_clauses.append("pt.team_id = %s")
        params.append(team_id)
        
    where_sql = " AND ".join(where_clauses)
    
    with get_db() as conn:
        cur = conn.cursor()
        
        # Get count query (with DISTINCT to avoid duplicates from joins)
        count_query = f"""
            SELECT COUNT(DISTINCT p.player_id)
            FROM player p
            LEFT JOIN player_sports ps ON p.player_id = ps.player_id
            LEFT JOIN sports s ON ps.sports_id = s.sports_id
            LEFT JOIN player_team pt ON p.player_id = pt.player_id
            LEFT JOIN team t ON pt.team_id = t.team_id
            WHERE {where_sql}
        """
        cur.execute(count_query, params)
        total = cur.fetchone()["count"]
        
        # Get players data
        data_query = f"""
            SELECT DISTINCT p.player_id, p.name, p.age, p.phone, p.image_url
            FROM player p
            LEFT JOIN player_sports ps ON p.player_id = ps.player_id
            LEFT JOIN sports s ON ps.sports_id = s.sports_id
            LEFT JOIN player_team pt ON p.player_id = pt.player_id
            LEFT JOIN team t ON pt.team_id = t.team_id
            WHERE {where_sql}
            ORDER BY p.name
            LIMIT %s OFFSET %s
        """
        cur.execute(data_query, params + [limit, offset])
        data = cur.fetchall()
        
        return {"data": data, "total": total, "page": page, "limit": limit}

@app.get("/api/players/{player_id}", response_model=PlayerDetail)
def get_player(player_id: str):
    with get_db() as conn:
        cur = conn.cursor()
        player = _player_detail(cur, player_id)
        if not player:
            raise HTTPException(status_code=404, detail="Player not found")
        return player

@app.post("/api/players", response_model=PlayerDetail, status_code=201)
def create_player(data: PlayerCreate, current_user: dict = admin_or_coach):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO player (player_id, name, age, phone, image_url)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING player_id, name, age, phone, image_url
                """,
                (data.player_id, data.name, data.age, data.phone, data.image_url),
            )
            for email in data.emails:
                cur.execute(
                    "INSERT INTO player_email (player_id, email) VALUES (%s, %s)",
                    (data.player_id, email),
                )
            for sports_id in data.sport_ids:
                cur.execute(
                    "INSERT INTO player_sports (player_id, sports_id) VALUES (%s, %s)",
                    (data.player_id, sports_id),
                )
            # Initialize empty stats
            cur.execute(
                """
                INSERT INTO player_stats (player_id, matches_played, goals, assists, runs, wickets, strike_rate, average, yellow_cards, red_cards)
                VALUES (%s, 0, 0, 0, 0, 0, 0.0, 0.0, 0, 0)
                """,
                (data.player_id,)
            )
            return _player_detail(cur, data.player_id)
    except Exception as exc:
        db_error(exc)

@app.put("/api/players/{player_id}", response_model=PlayerOut)
def update_player(player_id: str, data: PlayerUpdate, current_user: dict = any_user):
    # Role protection: Admin/Coach or Player themselves updating their own profile
    if current_user["role"] not in ["Admin", "Coach"] and current_user["player_id"] != player_id:
        raise HTTPException(
            status_code=403,
            detail="You are only authorized to update your own profile details"
        )
        
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    set_clause = ", ".join(f"{key} = %s" for key in fields)
    values = list(fields.values()) + [player_id]

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                f"UPDATE player SET {set_clause} WHERE player_id = %s "
                "RETURNING player_id, name, age, phone, image_url",
                values,
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Player not found")
            return row
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/players/{player_id}", status_code=204)
def delete_player(player_id: str, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM player WHERE player_id = %s RETURNING player_id", (player_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Player not found")

@app.post("/api/players/{player_id}/emails", status_code=201)
def add_player_email(player_id: str, data: EmailCreate, current_user: dict = any_user):
    # Check permissions
    if current_user["role"] not in ["Admin", "Coach"] and current_user["player_id"] != player_id:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute("SELECT 1 FROM player WHERE player_id = %s", (player_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Player not found")
            cur.execute(
                "INSERT INTO player_email (player_id, email) VALUES (%s, %s)",
                (player_id, data.email),
            )
            return {"player_id": player_id, "email": data.email}
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/players/{player_id}/emails/{email}", status_code=204)
def remove_player_email(player_id: str, email: str, current_user: dict = any_user):
    # Check permissions
    if current_user["role"] not in ["Admin", "Coach"] and current_user["player_id"] != player_id:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM player_email WHERE player_id = %s AND email = %s RETURNING email",
            (player_id, email),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Email not found")

@app.post("/api/players/{player_id}/sports/{sports_id}", status_code=201)
def add_player_sport(player_id: str, sports_id: int, current_user: dict = any_user):
    # Check permissions
    if current_user["role"] not in ["Admin", "Coach"] and current_user["player_id"] != player_id:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                "INSERT INTO player_sports (player_id, sports_id) VALUES (%s, %s)",
                (player_id, sports_id),
            )
            return {"player_id": player_id, "sports_id": sports_id}
    except Exception as exc:
        db_error(exc)

@app.delete("/api/players/{player_id}/sports/{sports_id}", status_code=204)
def remove_player_sport(player_id: str, sports_id: int, current_user: dict = any_user):
    # Check permissions
    if current_user["role"] not in ["Admin", "Coach"] and current_user["player_id"] != player_id:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM player_sports WHERE player_id = %s AND sports_id = %s RETURNING sports_id",
            (player_id, sports_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Sport link not found")

# ===================== PROFILE IMAGE UPLOAD =====================

@app.post("/api/players/{player_id}/upload-image")
def upload_player_image(
    player_id: str,
    file: UploadFile = File(...),
    current_user: dict = any_user
):
    # Validate permission: Admin/Coach or the Player uploading for themselves
    if current_user["role"] not in ["Admin", "Coach"] and current_user["player_id"] != player_id:
        raise HTTPException(
            status_code=403,
            detail="You are not authorized to upload a profile picture for this player"
        )
        
    # Create static uploads directory
    os.makedirs("static/uploads", exist_ok=True)
    
    # Save file with secure unique name using extension
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in [".jpg", ".jpeg", ".png", ".webp", ".gif"]:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, WEBP, or GIF images are allowed")
        
    filename = f"profile_{player_id}{file_ext}"
    filepath = os.path.join("static/uploads", filename)
    
    try:
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        image_url = f"/static/uploads/{filename}"
        
        # Save image URL in Database
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE player SET image_url = %s WHERE player_id = %s RETURNING player_id",
                (image_url, player_id)
            )
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Player not found")
                
        return {"image_url": image_url}
        
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Image upload failed: {str(exc)}")

# ===================== PLAYER STATISTICS =====================

@app.get("/api/players/{player_id}/stats", response_model=PlayerStatsOut)
def get_player_stats(player_id: str):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM player_stats WHERE player_id = %s", (player_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Stats not found for this player")
        return row

@app.post("/api/players/{player_id}/stats", response_model=PlayerStatsOut, status_code=201)
def create_player_stats(player_id: str, data: PlayerStatsCreate, current_user: dict = admin_or_coach):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            
            # Check player exists
            cur.execute("SELECT 1 FROM player WHERE player_id = %s", (player_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Player not found")
                
            cur.execute(
                """
                INSERT INTO player_stats (
                    player_id, matches_played, goals, assists, runs, wickets, strike_rate, average, yellow_cards, red_cards
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING *
                """,
                (
                    player_id,
                    data.matches_played,
                    data.goals,
                    data.assists,
                    data.runs,
                    data.wickets,
                    data.strike_rate,
                    data.average,
                    data.yellow_cards,
                    data.red_cards
                )
            )
            return cur.fetchone()
    except Exception as exc:
        db_error(exc)

@app.put("/api/players/{player_id}/stats", response_model=PlayerStatsOut)
def update_player_stats(player_id: str, data: PlayerStatsUpdate, current_user: dict = admin_or_coach):
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail="No statistics to update")
        
    set_clause = ", ".join(f"{key} = %s" for key in fields)
    values = list(fields.values()) + [player_id]
    
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                f"UPDATE player_stats SET {set_clause} WHERE player_id = %s RETURNING *",
                values
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Stats record not found")
            return row
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/players/{player_id}/stats", status_code=204)
def delete_player_stats(player_id: str, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM player_stats WHERE player_id = %s RETURNING player_id", (player_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Player stats not found")

# ===================== TEAMS =====================

def _team_out(cur, team_id: int) -> dict | None:
    cur.execute(
        """
        SELECT t.team_id, t.name, t.sports_id, t.city, s.name AS sport_name
        FROM team t
        JOIN sports s ON t.sports_id = s.sports_id
        WHERE t.team_id = %s
        """,
        (team_id,),
    )
    return cur.fetchone()

@app.get("/api/teams")
def list_teams(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1)
):
    offset = (page - 1) * limit
    with get_db() as conn:
        cur = conn.cursor()
        
        # Get count
        cur.execute("SELECT COUNT(*) FROM team")
        total = cur.fetchone()["count"]
        
        # Get data
        cur.execute(
            """
            SELECT t.team_id, t.name, t.sports_id, t.city, s.name AS sport_name
            FROM team t
            JOIN sports s ON t.sports_id = s.sports_id
            ORDER BY t.name
            LIMIT %s OFFSET %s
            """,
            (limit, offset)
        )
        data = cur.fetchall()
        return {"data": data, "total": total, "page": page, "limit": limit}

@app.get("/api/teams/{team_id}", response_model=TeamOut)
def get_team(team_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        row = _team_out(cur, team_id)
        if not row:
            raise HTTPException(status_code=404, detail="Team not found")
        return row

@app.post("/api/teams", response_model=TeamOut, status_code=201)
def create_team(data: TeamCreate, current_user: dict = admin_or_coach):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO team (name, sports_id, city)
                VALUES (%s, %s, %s)
                RETURNING team_id
                """,
                (data.name, data.sports_id, data.city),
            )
            team_id = cur.fetchone()["team_id"]
            return _team_out(cur, team_id)
    except Exception as exc:
        db_error(exc)

@app.put("/api/teams/{team_id}", response_model=TeamOut)
def update_team(team_id: int, data: TeamUpdate, current_user: dict = admin_or_coach):
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    set_clause = ", ".join(f"{key} = %s" for key in fields)
    values = list(fields.values()) + [team_id]

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                f"UPDATE team SET {set_clause} WHERE team_id = %s RETURNING team_id",
                values,
            )
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Team not found")
            return _team_out(cur, team_id)
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/teams/{team_id}", status_code=204)
def delete_team(team_id: int, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM team WHERE team_id = %s RETURNING team_id", (team_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Team not found")

@app.get("/api/teams/{team_id}/players", response_model=list[TeamPlayerOut])
def list_team_players(team_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM team WHERE team_id = %s", (team_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Team not found")
        cur.execute(
            """
            SELECT pt.player_id, p.name, pt.jersey_number, pt.joined_date
            FROM player_team pt
            JOIN player p ON pt.player_id = p.player_id
            WHERE pt.team_id = %s
            ORDER BY p.name
            """,
            (team_id,),
        )
        return cur.fetchall()

@app.post("/api/teams/{team_id}/players", status_code=201)
def assign_player_to_team(team_id: int, data: PlayerTeamAssign, current_user: dict = admin_or_coach):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO player_team (player_id, team_id, jersey_number, joined_date)
                VALUES (%s, %s, %s, COALESCE(%s, CURRENT_DATE))
                """,
                (data.player_id, team_id, data.jersey_number, data.joined_date),
            )
            return {"team_id": team_id, **data.model_dump()}
    except Exception as exc:
        db_error(exc)

@app.delete("/api/teams/{team_id}/players/{player_id}", status_code=204)
def remove_player_from_team(team_id: int, player_id: str, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM player_team WHERE team_id = %s AND player_id = %s RETURNING player_id",
            (team_id, player_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Player not on this team")

# ===================== COACHES =====================

def _coach_out(cur, coach_id: int) -> dict | None:
    cur.execute(
        """
        SELECT c.coach_id, c.name, c.email, c.phone, c.team_id, t.name AS team_name
        FROM coach c
        LEFT JOIN team t ON c.team_id = t.team_id
        WHERE c.coach_id = %s
        """,
        (coach_id,),
    )
    return cur.fetchone()

@app.get("/api/coaches")
def list_coaches(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1)
):
    offset = (page - 1) * limit
    with get_db() as conn:
        cur = conn.cursor()
        
        # Get count
        cur.execute("SELECT COUNT(*) FROM coach")
        total = cur.fetchone()["count"]
        
        # Get data
        cur.execute(
            """
            SELECT c.coach_id, c.name, c.email, c.phone, c.team_id, t.name AS team_name
            FROM coach c
            LEFT JOIN team t ON c.team_id = t.team_id
            ORDER BY c.name
            LIMIT %s OFFSET %s
            """,
            (limit, offset)
        )
        data = cur.fetchall()
        return {"data": data, "total": total, "page": page, "limit": limit}

@app.get("/api/coaches/{coach_id}", response_model=CoachOut)
def get_coach(coach_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        row = _coach_out(cur, coach_id)
        if not row:
            raise HTTPException(status_code=404, detail="Coach not found")
        return row

@app.post("/api/coaches", response_model=CoachOut, status_code=201)
def create_coach(data: CoachCreate, current_user: dict = admin_only):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO coach (name, email, phone, team_id)
                VALUES (%s, %s, %s, %s)
                RETURNING coach_id
                """,
                (data.name, data.email, data.phone, data.team_id),
            )
            coach_id = cur.fetchone()["coach_id"]
            return _coach_out(cur, coach_id)
    except Exception as exc:
        db_error(exc)

@app.put("/api/coaches/{coach_id}", response_model=CoachOut)
def update_coach(coach_id: int, data: CoachUpdate, current_user: dict = admin_only):
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    set_clause = ", ".join(f"{key} = %s" for key in fields)
    values = list(fields.values()) + [coach_id]

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                f"UPDATE coach SET {set_clause} WHERE coach_id = %s RETURNING coach_id",
                values,
            )
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Coach not found")
            return _coach_out(cur, coach_id)
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/coaches/{coach_id}", status_code=204)
def delete_coach(coach_id: int, current_user: dict = admin_only):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM coach WHERE coach_id = %s RETURNING coach_id", (coach_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Coach not found")

# ===================== MATCHES =====================

def _match_out(cur, match_id: int) -> dict | None:
    cur.execute(
        """
        SELECT m.match_id, m.home_team_id, m.away_team_id, m.sports_id,
               m.match_date, m.home_score, m.away_score, m.venue, m.mvp_id,
               ht.name AS home_team_name, at.name AS away_team_name, s.name AS sport_name,
               p.name AS mvp_name
        FROM "match" m
        JOIN team ht ON m.home_team_id = ht.team_id
        JOIN team at ON m.away_team_id = at.team_id
        JOIN sports s ON m.sports_id = s.sports_id
        LEFT JOIN player p ON m.mvp_id = p.player_id
        WHERE m.match_id = %s
        """,
        (match_id,),
    )
    row = cur.fetchone()
    if not row:
        return None
        
    # Dynamically determine winner and loser
    row_dict = dict(row)
    h_score = row_dict["home_score"]
    a_score = row_dict["away_score"]
    
    if h_score > a_score:
        row_dict["winner_id"] = row_dict["home_team_id"]
        row_dict["winner_name"] = row_dict["home_team_name"]
        row_dict["loser_id"] = row_dict["away_team_id"]
        row_dict["loser_name"] = row_dict["away_team_name"]
    elif a_score > h_score:
        row_dict["winner_id"] = row_dict["away_team_id"]
        row_dict["winner_name"] = row_dict["away_team_name"]
        row_dict["loser_id"] = row_dict["home_team_id"]
        row_dict["loser_name"] = row_dict["home_team_name"]
    else:
        row_dict["winner_id"] = None
        row_dict["winner_name"] = "Draw"
        row_dict["loser_id"] = None
        row_dict["loser_name"] = "Draw"
        
    return row_dict

@app.get("/api/matches")
def list_matches(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1)
):
    offset = (page - 1) * limit
    with get_db() as conn:
        cur = conn.cursor()
        
        # Get count
        cur.execute('SELECT COUNT(*) FROM "match"')
        total = cur.fetchone()["count"]
        
        # Get data
        cur.execute(
            """
            SELECT m.match_id, m.home_team_id, m.away_team_id, m.sports_id,
                   m.match_date, m.home_score, m.away_score, m.venue, m.mvp_id,
                   ht.name AS home_team_name, at.name AS away_team_name, s.name AS sport_name,
                   p.name AS mvp_name
            FROM "match" m
            JOIN team ht ON m.home_team_id = ht.team_id
            JOIN team at ON m.away_team_id = at.team_id
            JOIN sports s ON m.sports_id = s.sports_id
            LEFT JOIN player p ON m.mvp_id = p.player_id
            ORDER BY m.match_date DESC
            LIMIT %s OFFSET %s
            """,
            (limit, offset)
        )
        rows = cur.fetchall()
        
        data = []
        for r in rows:
            row_dict = dict(r)
            h_score = row_dict["home_score"]
            a_score = row_dict["away_score"]
            if h_score > a_score:
                row_dict["winner_id"] = row_dict["home_team_id"]
                row_dict["winner_name"] = row_dict["home_team_name"]
                row_dict["loser_id"] = row_dict["away_team_id"]
                row_dict["loser_name"] = row_dict["away_team_name"]
            elif a_score > h_score:
                row_dict["winner_id"] = row_dict["away_team_id"]
                row_dict["winner_name"] = row_dict["away_team_name"]
                row_dict["loser_id"] = row_dict["home_team_id"]
                row_dict["loser_name"] = row_dict["home_team_name"]
            else:
                row_dict["winner_id"] = None
                row_dict["winner_name"] = "Draw"
                row_dict["loser_id"] = None
                row_dict["loser_name"] = "Draw"
            data.append(row_dict)
            
        return {"data": data, "total": total, "page": page, "limit": limit}

@app.get("/api/matches/{match_id}", response_model=MatchOut)
def get_match(match_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        row = _match_out(cur, match_id)
        if not row:
            raise HTTPException(status_code=404, detail="Match not found")
        return row

@app.post("/api/matches", response_model=MatchOut, status_code=201)
def create_match(data: MatchCreate, current_user: dict = admin_or_coach):
    if data.home_team_id == data.away_team_id:
        raise HTTPException(status_code=400, detail="Home and away team must be different")

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO "match"
                    (home_team_id, away_team_id, sports_id, match_date, home_score, away_score, venue, mvp_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING match_id
                """,
                (
                    data.home_team_id,
                    data.away_team_id,
                    data.sports_id,
                    data.match_date,
                    data.home_score,
                    data.away_score,
                    data.venue,
                    data.mvp_id
                ),
            )
            match_id = cur.fetchone()["match_id"]
            return _match_out(cur, match_id)
    except Exception as exc:
        db_error(exc)

@app.put("/api/matches/{match_id}", response_model=MatchOut)
def update_match(match_id: int, data: MatchUpdate, current_user: dict = admin_or_coach):
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    home = fields.get("home_team_id")
    away = fields.get("away_team_id")
    if home is not None and away is not None and home == away:
        raise HTTPException(status_code=400, detail="Home and away team must be different")

    set_clause = ", ".join(f"{key} = %s" for key in fields)
    values = list(fields.values()) + [match_id]

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                f'UPDATE "match" SET {set_clause} WHERE match_id = %s RETURNING match_id',
                values,
            )
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Match not found")
            return _match_out(cur, match_id)
    except HTTPException:
        raise
    except Exception as exc:
        db_error(exc)

@app.delete("/api/matches/{match_id}", status_code=204)
def delete_match(match_id: int, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute('DELETE FROM "match" WHERE match_id = %s RETURNING match_id', (match_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Match not found")

@app.get("/api/matches/{match_id}/players", response_model=list[MatchPlayerOut])
def list_match_players(match_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute('SELECT 1 FROM "match" WHERE match_id = %s', (match_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Match not found")
        cur.execute(
            """
            SELECT mp.match_id, mp.player_id, p.name AS player_name, mp.goals_scored
            FROM match_player mp
            JOIN player p ON mp.player_id = p.player_id
            WHERE mp.match_id = %s
            ORDER BY p.name
            """,
            (match_id,),
        )
        return cur.fetchall()

@app.post("/api/matches/{match_id}/players", response_model=MatchPlayerOut, status_code=201)
def add_match_player(match_id: int, data: MatchPlayerCreate, current_user: dict = admin_or_coach):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO match_player (match_id, player_id, goals_scored)
                VALUES (%s, %s, %s)
                """,
                (match_id, data.player_id, data.goals_scored),
            )
            cur.execute(
                """
                SELECT mp.match_id, mp.player_id, p.name AS player_name, mp.goals_scored
                FROM match_player mp
                JOIN player p ON mp.player_id = p.player_id
                WHERE mp.match_id = %s AND mp.player_id = %s
                """,
                (match_id, data.player_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Could not add player to match")
            return row
    except Exception as exc:
        db_error(exc)

@app.put("/api/matches/{match_id}/players/{player_id}", response_model=MatchPlayerOut)
def update_match_player(match_id: int, player_id: str, data: MatchPlayerUpdate, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE match_player SET goals_scored = %s
            WHERE match_id = %s AND player_id = %s
            RETURNING match_id, player_id, goals_scored
            """,
            (data.goals_scored, match_id, player_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Player not in this match")
        cur.execute("SELECT name FROM player WHERE player_id = %s", (player_id,))
        player = cur.fetchone()
        return {**row, "player_name": player["name"] if player else None}

@app.delete("/api/matches/{match_id}/players/{player_id}", status_code=204)
def remove_match_player(match_id: int, player_id: str, current_user: dict = admin_or_coach):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM match_player WHERE match_id = %s AND player_id = %s RETURNING player_id",
            (match_id, player_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Player not in this match")

# ===================== DASHBOARD ANALYTICS =====================

@app.get("/api/dashboard/analytics")
def get_analytics(current_user: dict = admin_only):
    with get_db() as conn:
        cur = conn.cursor()
        
        # 1. Fetch totals
        cur.execute("SELECT COUNT(*) FROM player")
        players_cnt = cur.fetchone()["count"]
        
        cur.execute("SELECT COUNT(*) FROM team")
        teams_cnt = cur.fetchone()["count"]
        
        cur.execute("SELECT COUNT(*) FROM sports")
        sports_cnt = cur.fetchone()["count"]
        
        cur.execute("SELECT COUNT(*) FROM coach")
        coaches_cnt = cur.fetchone()["count"]
        
        cur.execute("SELECT COUNT(*) FROM \"match\"")
        matches_cnt = cur.fetchone()["count"]
        
        # 2. Pie chart: Players per Sport
        cur.execute(
            """
            SELECT s.name AS name, COUNT(ps.player_id) AS value
            FROM sports s
            LEFT JOIN player_sports ps ON s.sports_id = ps.sports_id
            GROUP BY s.name
            ORDER BY value DESC
            """
        )
        pie_data = cur.fetchall()
        
        # 3. Bar chart: Performance goals & assists by players (Top 10)
        cur.execute(
            """
            SELECT p.name AS name, 
                   COALESCE(ps.goals, 0) AS goals, 
                   COALESCE(ps.assists, 0) AS assists,
                   COALESCE(ps.runs, 0) AS runs
            FROM player p
            JOIN player_stats ps ON p.player_id = ps.player_id
            ORDER BY (COALESCE(ps.goals, 0) + COALESCE(ps.assists, 0) + COALESCE(ps.runs, 0)/50) DESC
            LIMIT 10
            """
        )
        bar_data = cur.fetchall()
        
        # 4. Line chart: Matches scheduled/played per date
        cur.execute(
            """
            SELECT match_date::text AS name, COUNT(*) AS value
            FROM "match"
            GROUP BY match_date
            ORDER BY match_date ASC
            LIMIT 15
            """
        )
        line_data = cur.fetchall()
        
        return {
            "totals": {
                "players": players_cnt,
                "teams": teams_cnt,
                "sports": sports_cnt,
                "coaches": coaches_cnt,
                "matches": matches_cnt
            },
            "pie_data": pie_data,
            "bar_data": bar_data,
            "line_data": line_data
        }
