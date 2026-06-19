import logging
import bcrypt
from database import get_db

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("migration")

def run_migrations():
    logger.info("Starting migrations...")

    with get_db() as conn:
        cur = conn.cursor()

        # 1. Add image_url to player if not exists
        cur.execute("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='player' AND column_name='image_url';
        """)
        if not cur.fetchone():
            logger.info("Adding image_url column to player table...")
            cur.execute("ALTER TABLE player ADD COLUMN image_url VARCHAR(500);")

        # 2. Add mvp_id to match if not exists
        cur.execute("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='match' AND column_name='mvp_id';
        """)
        if not cur.fetchone():
            logger.info("Adding mvp_id column to match table...")
            cur.execute("ALTER TABLE match ADD COLUMN mvp_id VARCHAR(50) REFERENCES player(player_id) ON DELETE SET NULL;")

        # 3. Create users table if not exists
        logger.info("Creating users table if it does not exist...")
        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(100) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(20) NOT NULL CHECK (role IN ('Admin', 'Coach', 'Player', 'Viewer')),
                player_id VARCHAR(50) UNIQUE,
                FOREIGN KEY (player_id) REFERENCES player(player_id) ON DELETE SET NULL
            );
        """)

        # 4. Create player_stats table if not exists
        logger.info("Creating player_stats table if it does not exist...")
        cur.execute("""
            CREATE TABLE IF NOT EXISTS player_stats (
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
        """)

        # 5. Seed default users
        users_to_seed = [
            ("admin", "admin123", "Admin", None),
            ("coach", "coach123", "Coach", None),
            ("player", "player123", "Player", "P001"),
            ("viewer", "viewer123", "Viewer", None)
        ]

        for username, password, role, player_id in users_to_seed:
            cur.execute("SELECT 1 FROM users WHERE username = %s", (username,))
            if not cur.fetchone():
                logger.info(f"Seeding user: {username} ({role})...")
                hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
                cur.execute("""
                    INSERT INTO users (username, password_hash, role, player_id)
                    VALUES (%s, %s, %s, %s)
                """, (username, hashed, role, player_id))

        # 6. Seed default player stats for P001 to P005 if not already present
        player_ids = ["P001", "P002", "P003", "P004", "P005"]
        import random
        for p_id in player_ids:
            cur.execute("SELECT 1 FROM player_stats WHERE player_id = %s", (p_id,))
            if not cur.fetchone():
                logger.info(f"Seeding stats for player {p_id}...")
                cur.execute("""
                    INSERT INTO player_stats 
                    (player_id, matches_played, goals, assists, runs, wickets, strike_rate, average, yellow_cards, red_cards)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """, (
                    p_id,
                    random.randint(5, 20),
                    random.randint(2, 15),
                    random.randint(1, 10),
                    random.randint(50, 400),
                    random.randint(0, 8),
                    round(random.uniform(70.0, 150.0), 2),
                    round(random.uniform(15.0, 50.0), 2),
                    random.randint(0, 3),
                    random.randint(0, 1)
                ))

        conn.commit()
    logger.info("Migrations completed successfully.")

if __name__ == "__main__":
    run_migrations()
