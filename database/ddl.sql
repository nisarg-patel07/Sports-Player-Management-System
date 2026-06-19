DROP TABLE IF EXISTS player_stats CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS match_player CASCADE;
DROP TABLE IF EXISTS match CASCADE;
DROP TABLE IF EXISTS coach CASCADE;
DROP TABLE IF EXISTS player_team CASCADE;
DROP TABLE IF EXISTS team CASCADE;
DROP TABLE IF EXISTS player_sports CASCADE;
DROP TABLE IF EXISTS player_email CASCADE;
DROP TABLE IF EXISTS player CASCADE;
DROP TABLE IF EXISTS sports CASCADE;

CREATE TABLE sports (
    sports_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE player (
    player_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age > 0),
    phone VARCHAR(20),
    image_url VARCHAR(500)
);

CREATE TABLE player_email (
    player_id VARCHAR(50),
    email VARCHAR(255),
    PRIMARY KEY (player_id, email),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE
);

CREATE TABLE player_sports (
    player_id VARCHAR(50),
    sports_id INTEGER,
    PRIMARY KEY (player_id, sports_id),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE,
    FOREIGN KEY (sports_id) REFERENCES sports(sports_id) ON DELETE CASCADE
);

CREATE TABLE team (
    team_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    sports_id INTEGER NOT NULL,
    city VARCHAR(100),
    FOREIGN KEY (sports_id) REFERENCES sports(sports_id) ON DELETE CASCADE
);

CREATE TABLE player_team (
    player_id VARCHAR(50),
    team_id INTEGER,
    joined_date DATE DEFAULT CURRENT_DATE,
    jersey_number INTEGER CHECK (jersey_number > 0),
    PRIMARY KEY (player_id, team_id),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE,
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE CASCADE
);

CREATE TABLE coach (
    coach_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    team_id INTEGER UNIQUE,
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE SET NULL
);

CREATE TABLE match (
    match_id SERIAL PRIMARY KEY,
    home_team_id INTEGER NOT NULL,
    away_team_id INTEGER NOT NULL,
    sports_id INTEGER NOT NULL,
    match_date DATE NOT NULL,
    home_score INTEGER DEFAULT 0 CHECK (home_score >= 0),
    away_score INTEGER DEFAULT 0 CHECK (away_score >= 0),
    venue VARCHAR(150),
    mvp_id VARCHAR(50),
    FOREIGN KEY (home_team_id) REFERENCES team(team_id) ON DELETE CASCADE,
    FOREIGN KEY (away_team_id) REFERENCES team(team_id) ON DELETE CASCADE,
    FOREIGN KEY (sports_id) REFERENCES sports(sports_id) ON DELETE CASCADE,
    FOREIGN KEY (mvp_id) REFERENCES player(player_id) ON DELETE SET NULL,
    CHECK (home_team_id <> away_team_id)
);

CREATE TABLE match_player (
    match_id INTEGER,
    player_id VARCHAR(50),
    goals_scored INTEGER DEFAULT 0 CHECK (goals_scored >= 0),
    PRIMARY KEY (match_id, player_id),
    FOREIGN KEY (match_id) REFERENCES match(match_id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE
);

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('Admin', 'Coach', 'Player', 'Viewer')),
    player_id VARCHAR(50) UNIQUE,
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE SET NULL
);

CREATE TABLE player_stats (
    player_id VARCHAR(50) PRIMARY KEY,
    matches_played INTEGER DEFAULT 0 CHECK (matches_played >= 0),
    goals INTEGER DEFAULT 0 CHECK (goals >= 0),
    assists INTEGER DEFAULT 0 CHECK (assists >= 0),
    runs INTEGER DEFAULT 0 CHECK (runs >= 0),
    wickets INTEGER DEFAULT 0 CHECK (wickets >= 0),
    strike_rate NUMERIC(5, 2) DEFAULT 0.0 CHECK (strike_rate >= 0),
    average NUMERIC(5, 2) DEFAULT 0.0 CHECK (average >= 0),
    yellow_cards INTEGER DEFAULT 0 CHECK (yellow_cards >= 0),
    red_cards INTEGER DEFAULT 0 CHECK (red_cards >= 0),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE
);


INSERT INTO sports (name) VALUES
    ('Football'),
    ('Basketball'),
    ('Tennis'),
    ('Cricket'),
    ('Chess'),
    ('Volleyball'),
    ('Badminton'),
    ('Hockey');

INSERT INTO player (player_id, name, age, phone) VALUES
    ('P001', 'John Smith', 22, '555-0101'),
    ('P002', 'Maria Garcia', 24, '555-0102'),
    ('P003', 'David Lee', 21, '555-0103'),
    ('P004', 'Sarah Johnson', 23, '555-0104'),
    ('P005', 'Ahmed Khan', 25, '555-0105');

INSERT INTO player_email (player_id, email) VALUES
    ('P001', 'john.smith@email.com'),
    ('P002', 'maria.garcia@email.com'),
    ('P003', 'david.lee@email.com'),
    ('P004', 'sarah.j@email.com'),
    ('P005', 'ahmed.khan@email.com');

INSERT INTO player_sports (player_id, sports_id) VALUES
    ('P001', 1),
    ('P002', 1),
    ('P003', 2),
    ('P004', 2),
    ('P005', 1);

INSERT INTO team (name, sports_id, city) VALUES
    ('City FC', 1, 'New York'),
    ('United Stars', 1, 'Boston'),
    ('Hoops Elite', 2, 'Chicago'),
    ('Court Kings', 2, 'Detroit');

INSERT INTO player_team (player_id, team_id, jersey_number) VALUES
    ('P001', 1, 10),
    ('P002', 1, 7),
    ('P005', 2, 9),
    ('P003', 3, 23),
    ('P004', 3, 11);

INSERT INTO coach (name, email, phone, team_id) VALUES
    ('Coach Williams', 'williams@coach.com', '555-0201', 1),
    ('Coach Brown', 'brown@coach.com', '555-0202', 2),
    ('Coach Davis', 'davis@coach.com', '555-0203', 3),
    ('Coach Miller', 'miller@coach.com', '555-0204', 4);

INSERT INTO match (home_team_id, away_team_id, sports_id, match_date, home_score, away_score, venue) VALUES
    (1, 2, 1, '2026-03-15', 2, 1, 'City Stadium'),
    (3, 4, 2, '2026-03-20', 78, 72, 'Chicago Arena');

INSERT INTO match_player (match_id, player_id, goals_scored) VALUES
    (1, 'P001', 1),
    (1, 'P002', 1),
    (1, 'P005', 1),
    (2, 'P003', 0),
    (2, 'P004', 0);
