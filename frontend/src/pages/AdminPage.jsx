import { useEffect, useState } from "react";
import { api } from "../api";

const ADMIN_USER = import.meta.env.VITE_ADMIN_USER;
const ADMIN_PASS = import.meta.env.VITE_ADMIN_PASS;
const AUTH_KEY = "sport_admin_auth";

export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(() => sessionStorage.getItem(AUTH_KEY) === "1");
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState("players");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [sports, setSports] = useState([]);
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [matches, setMatches] = useState([]);

  const [playerForm, setPlayerForm] = useState({
    player_id: "",
    name: "",
    age: "",
    phone: "",
    email: "",
    sports_id: "",
  });
  const [sportForm, setSportForm] = useState({ name: "" });
  const [teamForm, setTeamForm] = useState({ name: "", sports_id: "", city: "" });
  const [coachForm, setCoachForm] = useState({ name: "", email: "", phone: "", team_id: "" });
  const [matchForm, setMatchForm] = useState({
    home_team_id: "",
    away_team_id: "",
    sports_id: "",
    match_date: "",
    home_score: "0",
    away_score: "0",
    venue: "",
  });

  const loadAll = async () => {
    try {
      const [s, p, t, c, m] = await Promise.all([
        api.getSports(),
        api.getPlayers(),
        api.getTeams(),
        api.getCoaches(),
        api.getMatches(),
      ]);
      setSports(s);
      setPlayers(p);
      setTeams(t);
      setCoaches(c);
      setMatches(m);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (loggedIn) loadAll();
  }, [loggedIn]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (loginForm.username === ADMIN_USER && loginForm.password === ADMIN_PASS) {
      sessionStorage.setItem(AUTH_KEY, "1");
      setLoggedIn(true);
      setLoginError("");
    } else {
      setLoginError("Invalid username or password.");
    }
  };

  const logout = () => {
    sessionStorage.removeItem(AUTH_KEY);
    setLoggedIn(false);
  };

  const runAction = async (action, successMsg) => {
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(successMsg);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!loggedIn) {
    return (
      <div className="page">
        <div className="login-card card">
          <h2>Admin Login</h2>
          <p className="muted">Authorized staff only.</p>
          {loginError && <div className="alert error">{loginError}</div>}
          <form onSubmit={handleLogin} className="form-stack">
            <label>
              Username
              <input
                required
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
              />
            </label>
            <label>
              Password
              <input
                required
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              />
            </label>
            <button type="submit" className="btn primary">
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header row">
        <div>
          <h2>Admin Dashboard</h2>
          <p>Manage players, teams, sports, coaches, and matches.</p>
        </div>
        <button type="button" className="btn outline" onClick={logout}>
          Logout
        </button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="tabs">
        {["players", "teams", "sports", "coaches", "matches"].map((t) => (
          <button
            key={t}
            type="button"
            className={`tab ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === "players" && (
        <section className="card">
          <h3>Players</h3>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  api.createPlayer({
                    player_id: playerForm.player_id.trim(),
                    name: playerForm.name.trim(),
                    age: Number(playerForm.age),
                    phone: playerForm.phone.trim() || null,
                    emails: playerForm.email.trim() ? [playerForm.email.trim()] : [],
                    sport_ids: playerForm.sports_id ? [Number(playerForm.sports_id)] : [],
                  }),
                "Player added."
              ).then(() =>
                setPlayerForm({ player_id: "", name: "", age: "", phone: "", email: "", sports_id: "" })
              );
            }}
          >
            <input required placeholder="Player ID" value={playerForm.player_id} onChange={(e) => setPlayerForm({ ...playerForm, player_id: e.target.value })} />
            <input required placeholder="Name" value={playerForm.name} onChange={(e) => setPlayerForm({ ...playerForm, name: e.target.value })} />
            <input required type="number" min="1" placeholder="Age" value={playerForm.age} onChange={(e) => setPlayerForm({ ...playerForm, age: e.target.value })} />
            <input placeholder="Phone" value={playerForm.phone} onChange={(e) => setPlayerForm({ ...playerForm, phone: e.target.value })} />
            <input placeholder="Email" value={playerForm.email} onChange={(e) => setPlayerForm({ ...playerForm, email: e.target.value })} />
            <select value={playerForm.sports_id} onChange={(e) => setPlayerForm({ ...playerForm, sports_id: e.target.value })}>
              <option value="">Sport (optional)</option>
              {sports.map((s) => (
                <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
              ))}
            </select>
            <button type="submit" className="btn primary">Add Player</button>
          </form>
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Age</th><th>Phone</th><th></th></tr></thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.player_id}>
                  <td>{p.player_id}</td>
                  <td>{p.name}</td>
                  <td>{p.age}</td>
                  <td>{p.phone || "—"}</td>
                  <td>
                    <button type="button" className="btn danger small" onClick={() => runAction(() => api.deletePlayer(p.player_id), "Player deleted.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "teams" && (
        <section className="card">
          <h3>Teams</h3>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  api.createTeam({
                    name: teamForm.name.trim(),
                    sports_id: Number(teamForm.sports_id),
                    city: teamForm.city.trim() || null,
                  }),
                "Team added."
              ).then(() => setTeamForm({ name: "", sports_id: "", city: "" }));
            }}
          >
            <input required placeholder="Team name" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
            <select required value={teamForm.sports_id} onChange={(e) => setTeamForm({ ...teamForm, sports_id: e.target.value })}>
              <option value="">Select sport</option>
              {sports.map((s) => (
                <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
              ))}
            </select>
            <input placeholder="City" value={teamForm.city} onChange={(e) => setTeamForm({ ...teamForm, city: e.target.value })} />
            <button type="submit" className="btn primary">Add Team</button>
          </form>
          <table>
            <thead><tr><th>Name</th><th>Sport</th><th>City</th><th></th></tr></thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.team_id}>
                  <td>{t.name}</td>
                  <td>{t.sport_name}</td>
                  <td>{t.city || "—"}</td>
                  <td>
                    <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteTeam(t.team_id), "Team deleted.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "sports" && (
        <section className="card">
          <h3>Sports</h3>
          <form
            className="form-inline"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(() => api.createSport({ name: sportForm.name.trim() }), "Sport added.").then(() =>
                setSportForm({ name: "" })
              );
            }}
          >
            <input required placeholder="Sport name" value={sportForm.name} onChange={(e) => setSportForm({ name: e.target.value })} />
            <button type="submit" className="btn primary">Add Sport</button>
          </form>
          <table>
            <thead><tr><th>ID</th><th>Name</th><th></th></tr></thead>
            <tbody>
              {sports.map((s) => (
                <tr key={s.sports_id}>
                  <td>{s.sports_id}</td>
                  <td>{s.name}</td>
                  <td>
                    <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteSport(s.sports_id), "Sport deleted.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "coaches" && (
        <section className="card">
          <h3>Coaches</h3>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  api.createCoach({
                    name: coachForm.name.trim(),
                    email: coachForm.email.trim() || null,
                    phone: coachForm.phone.trim() || null,
                    team_id: coachForm.team_id ? Number(coachForm.team_id) : null,
                  }),
                "Coach added."
              ).then(() => setCoachForm({ name: "", email: "", phone: "", team_id: "" }));
            }}
          >
            <input required placeholder="Coach name" value={coachForm.name} onChange={(e) => setCoachForm({ ...coachForm, name: e.target.value })} />
            <input placeholder="Email" value={coachForm.email} onChange={(e) => setCoachForm({ ...coachForm, email: e.target.value })} />
            <input placeholder="Phone" value={coachForm.phone} onChange={(e) => setCoachForm({ ...coachForm, phone: e.target.value })} />
            <select value={coachForm.team_id} onChange={(e) => setCoachForm({ ...coachForm, team_id: e.target.value })}>
              <option value="">Team (optional)</option>
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.name}</option>
              ))}
            </select>
            <button type="submit" className="btn primary">Add Coach</button>
          </form>
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Team</th><th></th></tr></thead>
            <tbody>
              {coaches.map((c) => (
                <tr key={c.coach_id}>
                  <td>{c.name}</td>
                  <td>{c.email || "—"}</td>
                  <td>{c.team_name || "—"}</td>
                  <td>
                    <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteCoach(c.coach_id), "Coach deleted.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "matches" && (
        <section className="card">
          <h3>Matches</h3>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  api.createMatch({
                    home_team_id: Number(matchForm.home_team_id),
                    away_team_id: Number(matchForm.away_team_id),
                    sports_id: Number(matchForm.sports_id),
                    match_date: matchForm.match_date,
                    home_score: Number(matchForm.home_score),
                    away_score: Number(matchForm.away_score),
                    venue: matchForm.venue.trim() || null,
                  }),
                "Match added."
              ).then(() =>
                setMatchForm({
                  home_team_id: "",
                  away_team_id: "",
                  sports_id: "",
                  match_date: "",
                  home_score: "0",
                  away_score: "0",
                  venue: "",
                })
              );
            }}
          >
            <select required value={matchForm.home_team_id} onChange={(e) => setMatchForm({ ...matchForm, home_team_id: e.target.value })}>
              <option value="">Home team</option>
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.name}</option>
              ))}
            </select>
            <select required value={matchForm.away_team_id} onChange={(e) => setMatchForm({ ...matchForm, away_team_id: e.target.value })}>
              <option value="">Away team</option>
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.name}</option>
              ))}
            </select>
            <select required value={matchForm.sports_id} onChange={(e) => setMatchForm({ ...matchForm, sports_id: e.target.value })}>
              <option value="">Sport</option>
              {sports.map((s) => (
                <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
              ))}
            </select>
            <input required type="date" value={matchForm.match_date} onChange={(e) => setMatchForm({ ...matchForm, match_date: e.target.value })} />
            <input type="number" min="0" placeholder="Home score" value={matchForm.home_score} onChange={(e) => setMatchForm({ ...matchForm, home_score: e.target.value })} />
            <input type="number" min="0" placeholder="Away score" value={matchForm.away_score} onChange={(e) => setMatchForm({ ...matchForm, away_score: e.target.value })} />
            <input placeholder="Venue" value={matchForm.venue} onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })} />
            <button type="submit" className="btn primary">Add Match</button>
          </form>
          <table>
            <thead><tr><th>Date</th><th>Home</th><th>Score</th><th>Away</th><th>Sport</th><th></th></tr></thead>
            <tbody>
              {matches.map((m) => (
                <tr key={m.match_id}>
                  <td>{m.match_date}</td>
                  <td>{m.home_team_name}</td>
                  <td>{m.home_score} - {m.away_score}</td>
                  <td>{m.away_team_name}</td>
                  <td>{m.sport_name}</td>
                  <td>
                    <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteMatch(m.match_id), "Match deleted.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
