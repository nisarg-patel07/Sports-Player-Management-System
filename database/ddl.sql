-- Sports Player Management System - Database Schema
-- Simple beginner-level design (9 tables total)

-- Drop all tables to start fresh (child tables first)
DROP TABLE IF EXISTS match_player CASCADE;
DROP TABLE IF EXISTS match CASCADE;
DROP TABLE IF EXISTS coach CASCADE;
DROP TABLE IF EXISTS player_team CASCADE;
DROP TABLE IF EXISTS team CASCADE;
DROP TABLE IF EXISTS player_sports CASCADE;
DROP TABLE IF EXISTS player_email CASCADE;
DROP TABLE IF EXISTS player CASCADE;
DROP TABLE IF EXISTS sports CASCADE;

-- =============================================
-- CORE TABLES (original)
-- =============================================

-- Sports catalog (Football, Basketball, etc.)
CREATE TABLE sports (
    sports_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- Player basic info
CREATE TABLE player (
    player_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age > 0),
    phone VARCHAR(20)
);

-- A player can have multiple email addresses
CREATE TABLE player_email (
    player_id VARCHAR(50),
    email VARCHAR(255),
    PRIMARY KEY (player_id, email),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE
);

-- Which sports each player plays (many-to-many)
CREATE TABLE player_sports (
    player_id VARCHAR(50),
    sports_id INTEGER,
    PRIMARY KEY (player_id, sports_id),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE,
    FOREIGN KEY (sports_id) REFERENCES sports(sports_id) ON DELETE CASCADE
);

-- =============================================
-- NEW TABLES (teams, coaches, matches)
-- =============================================

-- Teams belong to one sport
CREATE TABLE team (
    team_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    sports_id INTEGER NOT NULL,
    city VARCHAR(100),
    FOREIGN KEY (sports_id) REFERENCES sports(sports_id) ON DELETE CASCADE
);

-- Which players are on which team (many-to-many)
CREATE TABLE player_team (
    player_id VARCHAR(50),
    team_id INTEGER,
    joined_date DATE DEFAULT CURRENT_DATE,
    jersey_number INTEGER CHECK (jersey_number > 0),
    PRIMARY KEY (player_id, team_id),
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE,
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE CASCADE
);

-- One coach per team (simple one-to-one link)
CREATE TABLE coach (
    coach_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    team_id INTEGER UNIQUE,
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE SET NULL
);

-- Matches between two teams
CREATE TABLE match (
    match_id SERIAL PRIMARY KEY,
    home_team_id INTEGER NOT NULL,
    away_team_id INTEGER NOT NULL,
    sports_id INTEGER NOT NULL,
    match_date DATE NOT NULL,
    home_score INTEGER DEFAULT 0 CHECK (home_score >= 0),
    away_score INTEGER DEFAULT 0 CHECK (away_score >= 0),
    venue VARCHAR(150),
    FOREIGN KEY (home_team_id) REFERENCES team(team_id) ON DELETE CASCADE,
    FOREIGN KEY (away_team_id) REFERENCES team(team_id) ON DELETE CASCADE,
    FOREIGN KEY (sports_id) REFERENCES sports(sports_id) ON DELETE CASCADE,
    CHECK (home_team_id <> away_team_id)
);

-- Which players played in a match and how many goals they scored
CREATE TABLE match_player (
    match_id INTEGER,
    player_id VARCHAR(50),
    goals_scored INTEGER DEFAULT 0 CHECK (goals_scored >= 0),
    PRIMARY KEY (match_id, player_id),
    FOREIGN KEY (match_id) REFERENCES match(match_id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE CASCADE
);

-- =============================================
-- SAMPLE DATA
-- =============================================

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
    ('P001', 1),  -- John plays Football
    ('P002', 1),  -- Maria plays Football
    ('P003', 2),  -- David plays Basketball
    ('P004', 2),  -- Sarah plays Basketball
    ('P005', 1);  -- Ahmed plays Football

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

-- =============================================
-- USEFUL QUERIES (examples for learning)
-- =============================================

-- List all players with their sports
-- SELECT p.name, s.name AS sport
-- FROM player p
-- JOIN player_sports ps ON p.player_id = ps.player_id
-- JOIN sports s ON ps.sports_id = s.sports_id;

-- List players on each team
-- SELECT t.name AS team, p.name AS player, pt.jersey_number
-- FROM team t
-- JOIN player_team pt ON t.team_id = pt.team_id
-- JOIN player p ON pt.player_id = p.player_id;

-- Match results with team names
-- SELECT m.match_date, ht.name AS home_team, m.home_score,
--        at.name AS away_team, m.away_score
-- FROM match m
-- JOIN team ht ON m.home_team_id = ht.team_id
-- JOIN team at ON m.away_team_id = at.team_id;
