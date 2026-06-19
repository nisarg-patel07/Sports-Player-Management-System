from datetime import date
from typing import Optional

from pydantic import BaseModel, Field


# ----- Sports -----
class SportCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)


class SportUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)


class SportOut(BaseModel):
    sports_id: int
    name: str


# ----- Player -----
class PlayerCreate(BaseModel):
    player_id: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=100)
    age: int = Field(..., gt=0)
    phone: Optional[str] = Field(None, max_length=20)
    image_url: Optional[str] = Field(None, max_length=500)
    emails: list[str] = []
    sport_ids: list[int] = []


class PlayerUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    age: Optional[int] = Field(None, gt=0)
    phone: Optional[str] = Field(None, max_length=20)
    image_url: Optional[str] = Field(None, max_length=500)


class PlayerOut(BaseModel):
    player_id: str
    name: str
    age: int
    phone: Optional[str] = None
    image_url: Optional[str] = None


# Player stats schema declared here to avoid circular dependencies
class PlayerStatsOut(BaseModel):
    player_id: str
    matches_played: int
    goals: int
    assists: int
    runs: int
    wickets: int
    strike_rate: float
    average: float
    yellow_cards: int
    red_cards: int


class PlayerDetail(PlayerOut):
    emails: list[str] = []
    sports: list[SportOut] = []
    teams: list["TeamBrief"] = []
    stats: Optional[PlayerStatsOut] = None


class EmailCreate(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)


# ----- Team -----
class TeamCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    sports_id: int
    city: Optional[str] = Field(None, max_length=100)


class TeamUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    sports_id: Optional[int] = None
    city: Optional[str] = Field(None, max_length=100)


class TeamBrief(BaseModel):
    team_id: int
    name: str
    city: Optional[str] = None


class TeamOut(TeamBrief):
    sports_id: int
    sport_name: Optional[str] = None


class PlayerTeamAssign(BaseModel):
    player_id: str
    jersey_number: Optional[int] = Field(None, gt=0)
    joined_date: Optional[date] = None


class TeamPlayerOut(BaseModel):
    player_id: str
    name: str
    jersey_number: Optional[int] = None
    joined_date: Optional[date] = None


# ----- Coach -----
class CoachCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=20)
    team_id: Optional[int] = None


class CoachUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    email: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=20)
    team_id: Optional[int] = None


class CoachOut(BaseModel):
    coach_id: int
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    team_id: Optional[int] = None
    team_name: Optional[str] = None


# ----- Match (table name is "match" in PostgreSQL) -----
class MatchCreate(BaseModel):
    home_team_id: int
    away_team_id: int
    sports_id: int
    match_date: date
    home_score: int = Field(0, ge=0)
    away_score: int = Field(0, ge=0)
    venue: Optional[str] = Field(None, max_length=150)
    mvp_id: Optional[str] = None


class MatchUpdate(BaseModel):
    home_team_id: Optional[int] = None
    away_team_id: Optional[int] = None
    sports_id: Optional[int] = None
    match_date: Optional[date] = None
    home_score: Optional[int] = Field(None, ge=0)
    away_score: Optional[int] = Field(None, ge=0)
    venue: Optional[str] = Field(None, max_length=150)
    mvp_id: Optional[str] = None


class MatchOut(BaseModel):
    match_id: int
    home_team_id: int
    away_team_id: int
    sports_id: int
    match_date: date
    home_score: int
    away_score: int
    venue: Optional[str] = None
    home_team_name: Optional[str] = None
    away_team_name: Optional[str] = None
    sport_name: Optional[str] = None
    mvp_id: Optional[str] = None
    mvp_name: Optional[str] = None
    winner_id: Optional[int] = None
    winner_name: Optional[str] = None
    loser_id: Optional[int] = None
    loser_name: Optional[str] = None


class MatchPlayerCreate(BaseModel):
    player_id: str
    goals_scored: int = Field(0, ge=0)


class MatchPlayerUpdate(BaseModel):
    goals_scored: int = Field(..., ge=0)


class MatchPlayerOut(BaseModel):
    match_id: int
    player_id: str
    player_name: Optional[str] = None
    goals_scored: int


# ----- Authentication & Users -----
class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=100)
    password: str = Field(..., min_length=6)
    role: str = Field(..., pattern="^(Admin|Coach|Player|Viewer)$")
    # Optional player fields for inline registration
    player_id: Optional[str] = Field(None, max_length=50)
    name: Optional[str] = Field(None, max_length=100)
    age: Optional[int] = Field(None, gt=0)
    phone: Optional[str] = Field(None, max_length=20)
    email: Optional[str] = Field(None, max_length=255)
    sports_id: Optional[int] = None


class UserLogin(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str
    username: str
    player_id: Optional[str] = None


class UserOut(BaseModel):
    id: int
    username: str
    role: str
    player_id: Optional[str] = None


# ----- Player Stats -----
class PlayerStatsCreate(BaseModel):
    matches_played: int = Field(0, ge=0)
    goals: int = Field(0, ge=0)
    assists: int = Field(0, ge=0)
    runs: int = Field(0, ge=0)
    wickets: int = Field(0, ge=0)
    strike_rate: float = Field(0.0, ge=0)
    average: float = Field(0.0, ge=0)
    yellow_cards: int = Field(0, ge=0)
    red_cards: int = Field(0, ge=0)


class PlayerStatsUpdate(BaseModel):
    matches_played: Optional[int] = Field(None, ge=0)
    goals: Optional[int] = Field(None, ge=0)
    assists: Optional[int] = Field(None, ge=0)
    runs: Optional[int] = Field(None, ge=0)
    wickets: Optional[int] = Field(None, ge=0)
    strike_rate: Optional[float] = Field(None, ge=0)
    average: Optional[float] = Field(None, ge=0)
    yellow_cards: Optional[int] = Field(None, ge=0)
    red_cards: Optional[int] = Field(None, ge=0)
