import psycopg2
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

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
)

app = FastAPI(title="Sports Player Management API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def db_error(exc: Exception):
    if isinstance(exc, psycopg2.errors.UniqueViolation):
        raise HTTPException(status_code=409, detail="Record already exists") from exc
    if isinstance(exc, psycopg2.errors.ForeignKeyViolation):
        raise HTTPException(status_code=400, detail="Invalid reference ID") from exc
    if isinstance(exc, psycopg2.errors.CheckViolation):
        raise HTTPException(status_code=400, detail="Invalid data for this record") from exc
    raise HTTPException(status_code=500, detail=str(exc)) from exc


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


# ===================== SPORTS =====================

@app.get("/api/sports", response_model=list[SportOut])
def list_sports():
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT sports_id, name FROM sports ORDER BY name")
        return cur.fetchall()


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
def create_sport(data: SportCreate):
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
def update_sport(sports_id: int, data: SportUpdate):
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
def delete_sport(sports_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM sports WHERE sports_id = %s RETURNING sports_id", (sports_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Sport not found")


# ===================== PLAYERS =====================

def _player_detail(cur, player_id: str) -> dict | None:
    cur.execute(
        "SELECT player_id, name, age, phone FROM player WHERE player_id = %s",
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

    return {**player, "emails": emails, "sports": sports, "teams": teams}


@app.get("/api/players", response_model=list[PlayerOut])
def list_players():
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT player_id, name, age, phone FROM player ORDER BY name")
        return cur.fetchall()


@app.get("/api/players/{player_id}", response_model=PlayerDetail)
def get_player(player_id: str):
    with get_db() as conn:
        cur = conn.cursor()
        player = _player_detail(cur, player_id)
        if not player:
            raise HTTPException(status_code=404, detail="Player not found")
        return player


@app.post("/api/players", response_model=PlayerDetail, status_code=201)
def create_player(data: PlayerCreate):
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO player (player_id, name, age, phone)
                VALUES (%s, %s, %s, %s)
                RETURNING player_id, name, age, phone
                """,
                (data.player_id, data.name, data.age, data.phone),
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
            return _player_detail(cur, data.player_id)
    except Exception as exc:
        db_error(exc)


@app.put("/api/players/{player_id}", response_model=PlayerOut)
def update_player(player_id: str, data: PlayerUpdate):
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
                "RETURNING player_id, name, age, phone",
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
def delete_player(player_id: str):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM player WHERE player_id = %s RETURNING player_id", (player_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Player not found")


@app.post("/api/players/{player_id}/emails", status_code=201)
def add_player_email(player_id: str, data: EmailCreate):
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
def remove_player_email(player_id: str, email: str):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM player_email WHERE player_id = %s AND email = %s RETURNING email",
            (player_id, email),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Email not found")


@app.post("/api/players/{player_id}/sports/{sports_id}", status_code=201)
def add_player_sport(player_id: str, sports_id: int):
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
def remove_player_sport(player_id: str, sports_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM player_sports WHERE player_id = %s AND sports_id = %s RETURNING sports_id",
            (player_id, sports_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Sport link not found")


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


@app.get("/api/teams", response_model=list[TeamOut])
def list_teams():
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT t.team_id, t.name, t.sports_id, t.city, s.name AS sport_name
            FROM team t
            JOIN sports s ON t.sports_id = s.sports_id
            ORDER BY t.name
            """
        )
        return cur.fetchall()


@app.get("/api/teams/{team_id}", response_model=TeamOut)
def get_team(team_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        row = _team_out(cur, team_id)
        if not row:
            raise HTTPException(status_code=404, detail="Team not found")
        return row


@app.post("/api/teams", response_model=TeamOut, status_code=201)
def create_team(data: TeamCreate):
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
def update_team(team_id: int, data: TeamUpdate):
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
def delete_team(team_id: int):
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
def assign_player_to_team(team_id: int, data: PlayerTeamAssign):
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
def remove_player_from_team(team_id: int, player_id: str):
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


@app.get("/api/coaches", response_model=list[CoachOut])
def list_coaches():
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT c.coach_id, c.name, c.email, c.phone, c.team_id, t.name AS team_name
            FROM coach c
            LEFT JOIN team t ON c.team_id = t.team_id
            ORDER BY c.name
            """
        )
        return cur.fetchall()


@app.get("/api/coaches/{coach_id}", response_model=CoachOut)
def get_coach(coach_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        row = _coach_out(cur, coach_id)
        if not row:
            raise HTTPException(status_code=404, detail="Coach not found")
        return row


@app.post("/api/coaches", response_model=CoachOut, status_code=201)
def create_coach(data: CoachCreate):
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
def update_coach(coach_id: int, data: CoachUpdate):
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
def delete_coach(coach_id: int):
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
               m.match_date, m.home_score, m.away_score, m.venue,
               ht.name AS home_team_name, at.name AS away_team_name, s.name AS sport_name
        FROM "match" m
        JOIN team ht ON m.home_team_id = ht.team_id
        JOIN team at ON m.away_team_id = at.team_id
        JOIN sports s ON m.sports_id = s.sports_id
        WHERE m.match_id = %s
        """,
        (match_id,),
    )
    return cur.fetchone()


@app.get("/api/matches", response_model=list[MatchOut])
def list_matches():
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT m.match_id, m.home_team_id, m.away_team_id, m.sports_id,
                   m.match_date, m.home_score, m.away_score, m.venue,
                   ht.name AS home_team_name, at.name AS away_team_name, s.name AS sport_name
            FROM "match" m
            JOIN team ht ON m.home_team_id = ht.team_id
            JOIN team at ON m.away_team_id = at.team_id
            JOIN sports s ON m.sports_id = s.sports_id
            ORDER BY m.match_date DESC
            """
        )
        return cur.fetchall()


@app.get("/api/matches/{match_id}", response_model=MatchOut)
def get_match(match_id: int):
    with get_db() as conn:
        cur = conn.cursor()
        row = _match_out(cur, match_id)
        if not row:
            raise HTTPException(status_code=404, detail="Match not found")
        return row


@app.post("/api/matches", response_model=MatchOut, status_code=201)
def create_match(data: MatchCreate):
    if data.home_team_id == data.away_team_id:
        raise HTTPException(status_code=400, detail="Home and away team must be different")

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO "match"
                    (home_team_id, away_team_id, sports_id, match_date, home_score, away_score, venue)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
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
                ),
            )
            match_id = cur.fetchone()["match_id"]
            return _match_out(cur, match_id)
    except Exception as exc:
        db_error(exc)


@app.put("/api/matches/{match_id}", response_model=MatchOut)
def update_match(match_id: int, data: MatchUpdate):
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
def delete_match(match_id: int):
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
def add_match_player(match_id: int, data: MatchPlayerCreate):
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
def update_match_player(match_id: int, player_id: str, data: MatchPlayerUpdate):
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
def remove_match_player(match_id: int, player_id: str):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM match_player WHERE match_id = %s AND player_id = %s RETURNING player_id",
            (match_id, player_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Player not in this match")
