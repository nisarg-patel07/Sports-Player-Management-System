import { useEffect, useState } from "react";
import { api } from "../api";
import { 
  ChevronLeft, 
  ChevronRight, 
  Trash2, 
  Plus, 
  Award, 
  ShieldAlert, 
  FolderPlus,
  Users,
  Trophy,
  Activity,
  Calendar,
  GraduationCap
} from "lucide-react";

export default function AdminPage({ currentUser }) {
  const isAdmin = currentUser && currentUser.role === "Admin";
  const isCoach = currentUser && currentUser.role === "Coach";
  
  // Available tabs depending on role
  const availableTabs = isCoach ? ["players", "teams"] : ["players", "teams", "sports", "coaches", "matches"];
  const [tab, setTab] = useState("players");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Paginated Listings state
  const [sports, setSports] = useState([]);
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [matches, setMatches] = useState([]);

  // Pagination states
  const [pages, setPages] = useState({ players: 1, teams: 1, sports: 1, coaches: 1, matches: 1 });
  const [limits, setLimits] = useState({ players: 5, teams: 5, sports: 5, coaches: 5, matches: 5 });
  const [totals, setTotals] = useState({ players: 0, teams: 0, sports: 0, coaches: 0, matches: 0 });

  // Stats Editor State
  const [editingStatsPlayerId, setEditingStatsPlayerId] = useState("");
  const [statsForm, setStatsForm] = useState({
    matches_played: 0,
    goals: 0,
    assists: 0,
    runs: 0,
    wickets: 0,
    strike_rate: 0,
    average: 0,
    yellow_cards: 0,
    red_cards: 0
  });

  // Forms state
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
    mvp_id: ""
  });

  // Loaders for each listing type
  const loadSports = async () => {
    try {
      const res = await api.getSports(pages.sports, limits.sports);
      setSports(res.data || []);
      setTotals(prev => ({ ...prev, sports: res.total || 0 }));
    } catch (err) {
      setError(err.message);
    }
  };

  const loadPlayers = async () => {
    try {
      const res = await api.getPlayers({ page: pages.players, limit: limits.players });
      setPlayers(res.data || []);
      setTotals(prev => ({ ...prev, players: res.total || 0 }));
    } catch (err) {
      setError(err.message);
    }
  };

  const loadTeams = async () => {
    try {
      const res = await api.getTeams(pages.teams, limits.teams);
      setTeams(res.data || []);
      setTotals(prev => ({ ...prev, teams: res.total || 0 }));
    } catch (err) {
      setError(err.message);
    }
  };

  const loadCoaches = async () => {
    try {
      const res = await api.getCoaches(pages.coaches, limits.coaches);
      setCoaches(res.data || []);
      setTotals(prev => ({ ...prev, coaches: res.total || 0 }));
    } catch (err) {
      setError(err.message);
    }
  };

  const loadMatches = async () => {
    try {
      const res = await api.getMatches(pages.matches, limits.matches);
      setMatches(res.data || []);
      setTotals(prev => ({ ...prev, matches: res.total || 0 }));
    } catch (err) {
      setError(err.message);
    }
  };

  // Trigger loads based on active tab and page shifts
  useEffect(() => {
    if (tab === "sports") loadSports();
    if (tab === "players") loadPlayers();
    if (tab === "teams") loadTeams();
    if (tab === "coaches") loadCoaches();
    if (tab === "matches") loadMatches();
  }, [tab, pages.sports, pages.players, pages.teams, pages.coaches, pages.matches]);

  // Load dropdown catalogs on load
  const [dropdownSports, setDropdownSports] = useState([]);
  const [dropdownTeams, setDropdownTeams] = useState([]);
  const [dropdownPlayers, setDropdownPlayers] = useState([]);

  const loadCatalogs = async () => {
    try {
      const [sportsCat, teamsCat, playersCat] = await Promise.all([
        api.getSports(1, 100),
        api.getTeams(1, 100),
        api.getPlayers({ page: 1, limit: 100 })
      ]);
      setDropdownSports(sportsCat.data || []);
      setDropdownTeams(teamsCat.data || []);
      setDropdownPlayers(playersCat.data || []);
    } catch {
      // Swallow drop errors
    }
  };

  useEffect(() => {
    loadCatalogs();
  }, [tab]);

  // Helper action runner
  const runAction = async (action, successMsg) => {
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(successMsg);
      // Reload active panel
      if (tab === "sports") loadSports();
      if (tab === "players") loadPlayers();
      if (tab === "teams") loadTeams();
      if (tab === "coaches") loadCoaches();
      if (tab === "matches") loadMatches();
      // Reload lookups
      loadCatalogs();
    } catch (err) {
      setError(err.message);
    }
  };

  // Stats operations
  const openStatsEditor = async (playerId) => {
    setError("");
    setMessage("");
    setEditingStatsPlayerId(playerId);
    try {
      const stats = await api.getPlayerStats(playerId);
      setStatsForm({
        matches_played: stats.matches_played,
        goals: stats.goals,
        assists: stats.assists,
        runs: stats.runs,
        wickets: stats.wickets,
        strike_rate: stats.strike_rate,
        average: stats.average,
        yellow_cards: stats.yellow_cards,
        red_cards: stats.red_cards
      });
    } catch (err) {
      // If stats record doesn't exist, start with 0s
      setStatsForm({
        matches_played: 0,
        goals: 0,
        assists: 0,
        runs: 0,
        wickets: 0,
        strike_rate: 0,
        average: 0,
        yellow_cards: 0,
        red_cards: 0
      });
    }
  };

  const savePlayerStats = async (e) => {
    e.preventDefault();
    runAction(async () => {
      try {
        await api.updatePlayerStats(editingStatsPlayerId, {
          matches_played: Number(statsForm.matches_played),
          goals: Number(statsForm.goals),
          assists: Number(statsForm.assists),
          runs: Number(statsForm.runs),
          wickets: Number(statsForm.wickets),
          strike_rate: Number(statsForm.strike_rate),
          average: Number(statsForm.average),
          yellow_cards: Number(statsForm.yellow_cards),
          red_cards: Number(statsForm.red_cards)
        });
      } catch (err) {
        // If updating fails because it doesn't exist, create it instead
        await api.createPlayerStats(editingStatsPlayerId, {
          matches_played: Number(statsForm.matches_played),
          goals: Number(statsForm.goals),
          assists: Number(statsForm.assists),
          runs: Number(statsForm.runs),
          wickets: Number(statsForm.wickets),
          strike_rate: Number(statsForm.strike_rate),
          average: Number(statsForm.average),
          yellow_cards: Number(statsForm.yellow_cards),
          red_cards: Number(statsForm.red_cards)
        });
      }
      setEditingStatsPlayerId("");
    }, "Player statistics updated successfully!");
  };

  const handlePrevPage = (type) => {
    setPages(prev => ({ ...prev, [type]: Math.max(1, prev[type] - 1) }));
  };

  const handleNextPage = (type) => {
    const totalPages = Math.ceil(totals[type] / limits[type]);
    setPages(prev => ({ ...prev, [type]: Math.min(totalPages, prev[type] + 1) }));
  };

  return (
    <div className="page">
      <div className="page-header row items-center justify-between">
        <div>
          <h2>Admin Portal</h2>
          <p className="muted">
            You are logged in with {currentUser.role} privileges.
          </p>
        </div>
        <div className="badge badge-indigo row items-center gap-1">
          <Award size={14} /> Registered Staff View
        </div>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="tabs">
        {availableTabs.map((t) => (
          <button
            key={t}
            type="button"
            className={`tab ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t === "players" && <Users size={14} className="tab-icon" />}
            {t === "teams" && <Trophy size={14} className="tab-icon" />}
            {t === "sports" && <Activity size={14} className="tab-icon" />}
            {t === "coaches" && <GraduationCap size={14} className="tab-icon" />}
            {t === "matches" && <Calendar size={14} className="tab-icon" />}
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* ===================== PLAYERS TAB ===================== */}
      {tab === "players" && (
        <section className="card glassmorphism">
          <div className="card-header row items-center gap-2">
            <Users size={20} className="text-purple" />
            <h3>Players Manager</h3>
          </div>
          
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
              {dropdownSports.map((s) => (
                <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
              ))}
            </select>
            <button type="submit" className="btn primary row items-center gap-1">
              <Plus size={16} /> Add Player
            </button>
          </form>

          {/* Stats editor panel if active */}
          {editingStatsPlayerId && (
            <div className="stats-editor-overlay animate-fade-in">
              <div className="stats-editor-card glassmorphism">
                <div className="editor-header row justify-between items-center">
                  <h4>Edit Stats for {editingStatsPlayerId}</h4>
                  <button type="button" className="close-btn" onClick={() => setEditingStatsPlayerId("")}>&times;</button>
                </div>
                <form onSubmit={savePlayerStats} className="form-grid-three">
                  <label>
                    Matches Played
                    <input type="number" min="0" value={statsForm.matches_played} onChange={(e) => setStatsForm({ ...statsForm, matches_played: e.target.value })} />
                  </label>
                  <label>
                    Goals
                    <input type="number" min="0" value={statsForm.goals} onChange={(e) => setStatsForm({ ...statsForm, goals: e.target.value })} />
                  </label>
                  <label>
                    Assists
                    <input type="number" min="0" value={statsForm.assists} onChange={(e) => setStatsForm({ ...statsForm, assists: e.target.value })} />
                  </label>
                  <label>
                    Runs
                    <input type="number" min="0" value={statsForm.runs} onChange={(e) => setStatsForm({ ...statsForm, runs: e.target.value })} />
                  </label>
                  <label>
                    Wickets
                    <input type="number" min="0" value={statsForm.wickets} onChange={(e) => setStatsForm({ ...statsForm, wickets: e.target.value })} />
                  </label>
                  <label>
                    Strike Rate
                    <input type="number" step="0.01" min="0" value={statsForm.strike_rate} onChange={(e) => setStatsForm({ ...statsForm, strike_rate: e.target.value })} />
                  </label>
                  <label>
                    Average
                    <input type="number" step="0.01" min="0" value={statsForm.average} onChange={(e) => setStatsForm({ ...statsForm, average: e.target.value })} />
                  </label>
                  <label>
                    Yellow Cards
                    <input type="number" min="0" value={statsForm.yellow_cards} onChange={(e) => setStatsForm({ ...statsForm, yellow_cards: e.target.value })} />
                  </label>
                  <label>
                    Red Cards
                    <input type="number" min="0" value={statsForm.red_cards} onChange={(e) => setStatsForm({ ...statsForm, red_cards: e.target.value })} />
                  </label>
                  <div className="btn-container-align">
                    <button type="submit" className="btn primary full-width">Update Stats</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="table-responsive">
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Age</th><th>Phone</th><th>Actions</th></tr></thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.player_id}>
                    <td><span className="badge badge-indigo">{p.player_id}</span></td>
                    <td className="font-semibold">{p.name}</td>
                    <td>{p.age}</td>
                    <td>{p.phone || "—"}</td>
                    <td>
                      <div className="row gap-2">
                        <button type="button" className="btn small outline row items-center gap-1" onClick={() => openStatsEditor(p.player_id)}>
                          <Award size={14} /> Stats
                        </button>
                        <button type="button" className="btn danger small" onClick={() => runAction(() => api.deletePlayer(p.player_id), "Player deleted.")}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar row justify-between items-center mt-4">
            <span className="pagination-info">Page {pages.players} of {Math.ceil(totals.players / limits.players) || 1}</span>
            <div className="pagination-buttons">
              <button type="button" className="btn pagination-btn" disabled={pages.players <= 1} onClick={() => handlePrevPage("players")}><ChevronLeft size={16} /></button>
              <button type="button" className="btn pagination-btn" disabled={pages.players >= Math.ceil(totals.players / limits.players)} onClick={() => handleNextPage("players")}><ChevronRight size={16} /></button>
            </div>
          </div>
        </section>
      )}

      {/* ===================== TEAMS TAB ===================== */}
      {tab === "teams" && (
        <section className="card glassmorphism">
          <div className="card-header row items-center gap-2">
            <Trophy size={20} className="text-green" />
            <h3>Teams Manager</h3>
          </div>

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
              {dropdownSports.map((s) => (
                <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
              ))}
            </select>
            <input placeholder="City" value={teamForm.city} onChange={(e) => setTeamForm({ ...teamForm, city: e.target.value })} />
            <button type="submit" className="btn primary row items-center gap-1">
              <Plus size={16} /> Add Team
            </button>
          </form>

          <div className="table-responsive">
            <table>
              <thead><tr><th>Name</th><th>Sport</th><th>City</th><th></th></tr></thead>
              <tbody>
                {teams.map((t) => (
                  <tr key={t.team_id}>
                    <td className="font-semibold">{t.name}</td>
                    <td>{t.sport_name}</td>
                    <td>{t.city || "—"}</td>
                    <td>
                      <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteTeam(t.team_id), "Team deleted.")}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar row justify-between items-center mt-4">
            <span className="pagination-info">Page {pages.teams} of {Math.ceil(totals.teams / limits.teams) || 1}</span>
            <div className="pagination-buttons">
              <button type="button" className="btn pagination-btn" disabled={pages.teams <= 1} onClick={() => handlePrevPage("teams")}><ChevronLeft size={16} /></button>
              <button type="button" className="btn pagination-btn" disabled={pages.teams >= Math.ceil(totals.teams / limits.teams)} onClick={() => handleNextPage("teams")}><ChevronRight size={16} /></button>
            </div>
          </div>
        </section>
      )}

      {/* ===================== SPORTS TAB ===================== */}
      {tab === "sports" && isAdmin && (
        <section className="card glassmorphism">
          <div className="card-header row items-center gap-2">
            <Activity size={20} className="text-purple" />
            <h3>Sports Catalog</h3>
          </div>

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
            <button type="submit" className="btn primary row items-center gap-1">
              <Plus size={16} /> Add Sport
            </button>
          </form>

          <div className="table-responsive">
            <table>
              <thead><tr><th>ID</th><th>Name</th><th></th></tr></thead>
              <tbody>
                {sports.map((s) => (
                  <tr key={s.sports_id}>
                    <td>{s.sports_id}</td>
                    <td className="font-semibold">{s.name}</td>
                    <td>
                      <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteSport(s.sports_id), "Sport deleted.")}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar row justify-between items-center mt-4">
            <span className="pagination-info">Page {pages.sports} of {Math.ceil(totals.sports / limits.sports) || 1}</span>
            <div className="pagination-buttons">
              <button type="button" className="btn pagination-btn" disabled={pages.sports <= 1} onClick={() => handlePrevPage("sports")}><ChevronLeft size={16} /></button>
              <button type="button" className="btn pagination-btn" disabled={pages.sports >= Math.ceil(totals.sports / limits.sports)} onClick={() => handleNextPage("sports")}><ChevronRight size={16} /></button>
            </div>
          </div>
        </section>
      )}

      {/* ===================== COACHES TAB ===================== */}
      {tab === "coaches" && isAdmin && (
        <section className="card glassmorphism">
          <div className="card-header row items-center gap-2">
            <GraduationCap size={20} className="text-amber" />
            <h3>Coaches Manager</h3>
          </div>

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
              {dropdownTeams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.name}</option>
              ))}
            </select>
            <button type="submit" className="btn primary row items-center gap-1">
              <Plus size={16} /> Add Coach
            </button>
          </form>

          <div className="table-responsive">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Team</th><th></th></tr></thead>
              <tbody>
                {coaches.map((c) => (
                  <tr key={c.coach_id}>
                    <td className="font-semibold">{c.name}</td>
                    <td>{c.email || "—"}</td>
                    <td>{c.team_name || "—"}</td>
                    <td>
                      <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteCoach(c.coach_id), "Coach deleted.")}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar row justify-between items-center mt-4">
            <span className="pagination-info">Page {pages.coaches} of {Math.ceil(totals.coaches / limits.coaches) || 1}</span>
            <div className="pagination-buttons">
              <button type="button" className="btn pagination-btn" disabled={pages.coaches <= 1} onClick={() => handlePrevPage("coaches")}><ChevronLeft size={16} /></button>
              <button type="button" className="btn pagination-btn" disabled={pages.coaches >= Math.ceil(totals.coaches / limits.coaches)} onClick={() => handleNextPage("coaches")}><ChevronRight size={16} /></button>
            </div>
          </div>
        </section>
      )}

      {/* ===================== MATCHES TAB ===================== */}
      {tab === "matches" && isAdmin && (
        <section className="card glassmorphism">
          <div className="card-header row items-center gap-2">
            <Calendar size={20} className="text-rose" />
            <h3>Matches & Results Manager</h3>
          </div>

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
                    mvp_id: matchForm.mvp_id || null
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
                  mvp_id: ""
                })
              );
            }}
          >
            <select required value={matchForm.home_team_id} onChange={(e) => setMatchForm({ ...matchForm, home_team_id: e.target.value })}>
              <option value="">Home team</option>
              {dropdownTeams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.name}</option>
              ))}
            </select>
            <select required value={matchForm.away_team_id} onChange={(e) => setMatchForm({ ...matchForm, away_team_id: e.target.value })}>
              <option value="">Away team</option>
              {dropdownTeams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.name}</option>
              ))}
            </select>
            <select required value={matchForm.sports_id} onChange={(e) => setMatchForm({ ...matchForm, sports_id: e.target.value })}>
              <option value="">Sport</option>
              {dropdownSports.map((s) => (
                <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
              ))}
            </select>
            <input required type="date" value={matchForm.match_date} onChange={(e) => setMatchForm({ ...matchForm, match_date: e.target.value })} />
            <input type="number" min="0" placeholder="Home score" value={matchForm.home_score} onChange={(e) => setMatchForm({ ...matchForm, home_score: e.target.value })} />
            <input type="number" min="0" placeholder="Away score" value={matchForm.away_score} onChange={(e) => setMatchForm({ ...matchForm, away_score: e.target.value })} />
            <input placeholder="Venue" value={matchForm.venue} onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })} />
            <select value={matchForm.mvp_id} onChange={(e) => setMatchForm({ ...matchForm, mvp_id: e.target.value })}>
              <option value="">Match MVP (Optional)</option>
              {dropdownPlayers.map((p) => (
                <option key={p.player_id} value={p.player_id}>{p.name} ({p.player_id})</option>
              ))}
            </select>
            <button type="submit" className="btn primary row items-center gap-1">
              <Plus size={16} /> Add Match
            </button>
          </form>

          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Matchup</th>
                  <th>Score</th>
                  <th>Sport</th>
                  <th>Winner</th>
                  <th>MVP</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => (
                  <tr key={m.match_id}>
                    <td>{m.match_date}</td>
                    <td>{m.home_team_name} vs {m.away_team_name}</td>
                    <td className="font-semibold">{m.home_score} - {m.away_score}</td>
                    <td>{m.sport_name}</td>
                    <td>
                      <span className={`badge ${m.winner_name === "Draw" ? "badge-yellow" : "badge-green"}`}>
                        {m.winner_name}
                      </span>
                    </td>
                    <td>{m.mvp_name ? <span className="badge badge-indigo">{m.mvp_name}</span> : "—"}</td>
                    <td>
                      <button type="button" className="btn danger small" onClick={() => runAction(() => api.deleteMatch(m.match_id), "Match deleted.")}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar row justify-between items-center mt-4">
            <span className="pagination-info">Page {pages.matches} of {Math.ceil(totals.matches / limits.matches) || 1}</span>
            <div className="pagination-buttons">
              <button type="button" className="btn pagination-btn" disabled={pages.matches <= 1} onClick={() => handlePrevPage("matches")}><ChevronLeft size={16} /></button>
              <button type="button" className="btn pagination-btn" disabled={pages.matches >= Math.ceil(totals.matches / limits.matches)} onClick={() => handleNextPage("matches")}><ChevronRight size={16} /></button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
