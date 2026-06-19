import { useEffect, useState } from "react";
import { api } from "../api";
import { 
  Search, 
  SlidersHorizontal, 
  User, 
  Mail, 
  Phone, 
  Activity, 
  ChevronLeft, 
  ChevronRight, 
  Upload, 
  Award, 
  Calendar,
  Layers
} from "lucide-react";

export default function PlayerPage({ currentUser }) {
  // Lists
  const [sports, setSports] = useState([]);
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  
  // Selection
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState(null);
  
  // Search, Filter & Pagination State
  const [search, setSearch] = useState("");
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");
  const [filterSport, setFilterSport] = useState("");
  const [filterTeam, setFilterTeam] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [total, setTotal] = useState(0);

  // Statuses
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Own Profile Editing State
  const [isEditingOwn, setIsEditingOwn] = useState(false);
  const [ownProfileForm, setOwnProfileForm] = useState({
    name: "",
    age: "",
    phone: "",
    email: "",
    sport_id: ""
  });

  // Player registration form (unauthenticated portal registration)
  const [form, setForm] = useState({
    player_id: "",
    name: "",
    age: "",
    phone: "",
    email: "",
    sports_id: "",
  });

  const loadFilterData = async () => {
    try {
      const [sportsRes, teamsRes] = await Promise.all([
        api.getSports(1, 100),
        api.getTeams(1, 100)
      ]);
      setSports(sportsRes.data || []);
      setTeams(teamsRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const loadPlayers = async () => {
    try {
      setLoading(true);
      const res = await api.getPlayers({
        search: search.trim(),
        age_min: ageMin ? Number(ageMin) : null,
        age_max: ageMax ? Number(ageMax) : null,
        sport_id: filterSport ? Number(filterSport) : null,
        team_id: filterTeam ? Number(filterTeam) : null,
        page,
        limit
      });
      setPlayers(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFilterData();
  }, []);

  useEffect(() => {
    loadPlayers();
  }, [search, ageMin, ageMax, filterSport, filterTeam, page, limit]);

  // Load editing state for own profile
  useEffect(() => {
    if (currentUser && currentUser.role === "Player" && currentUser.player_id) {
      api.getPlayer(currentUser.player_id)
        .then((data) => {
          setOwnProfileForm({
            name: data.name,
            age: data.age,
            phone: data.phone || "",
            email: data.emails && data.emails.length > 0 ? data.emails[0] : "",
            sport_id: data.sports && data.sports.length > 0 ? data.sports[0].sports_id : ""
          });
        })
        .catch(() => {});
    }
  }, [currentUser]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      await api.createPlayer({
        player_id: form.player_id.trim(),
        name: form.name.trim(),
        age: Number(form.age),
        phone: form.phone.trim() || null,
        emails: form.email.trim() ? [form.email.trim()] : [],
        sport_ids: form.sports_id ? [Number(form.sports_id)] : [],
      });
      setMessage("Registration successful. Welcome aboard!");
      setForm({ player_id: "", name: "", age: "", phone: "", email: "", sports_id: "" });
      setPage(1);
      await loadPlayers();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOwnProfile = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const pid = currentUser.player_id;
      // Update core player record
      await api.updatePlayer(pid, {
        name: ownProfileForm.name.trim(),
        age: Number(ownProfileForm.age),
        phone: ownProfileForm.phone.trim() || null
      });

      // Update emails (simple check)
      if (ownProfileForm.email.trim()) {
        try {
          await api.addPlayerEmail(pid, { email: ownProfileForm.email.trim() });
        } catch {
          // If already exists or fails, ignore or swallow
        }
      }

      // Update sport preference
      if (ownProfileForm.sport_id) {
        try {
          await api.addPlayerSport(pid, Number(ownProfileForm.sport_id));
        } catch {
          // Ignore if link already exists
        }
      }

      setMessage("Your profile details have been successfully updated.");
      setIsEditingOwn(false);
      await loadPlayers();
      // If currently viewing this player, reload the view card
      if (selectedId === pid) {
        viewPlayer(pid);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setError("");
    setMessage("");
    setUploading(true);
    try {
      const pid = currentUser.player_id;
      const res = await api.uploadImage(pid, file);
      setMessage("Profile picture uploaded successfully!");
      await loadPlayers();
      if (selectedId === pid) {
        viewPlayer(pid);
      }
    } catch (err) {
      setError(err.message || "Failed to upload image.");
    } finally {
      setUploading(false);
    }
  };

  const viewPlayer = async (playerId) => {
    setError("");
    setSelectedId(playerId);
    try {
      const data = await api.getPlayer(playerId);
      setDetail(data);
    } catch (err) {
      setError(err.message);
      setDetail(null);
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Player Portal</h2>
        <p>Manage your account or browse the registered player list and stats.</p>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      {/* --- OWN PROFILE MANAGEMENT SECTION (For Players) --- */}
      {currentUser && currentUser.role === "Player" && currentUser.player_id && (
        <section className="card glassmorphism highlighted-card">
          <div className="profile-widget-layout">
            <div className="profile-avatar-section">
              <div className="avatar-wrapperLarge">
                {detail && detail.player_id === currentUser.player_id && detail.image_url ? (
                  <img src={`http://localhost:8000${detail.image_url}`} alt="Avatar" className="profile-img-large" />
                ) : (
                  <User size={64} className="profile-icon-large text-purple" />
                )}
                <label className="upload-badge" title="Upload profile picture">
                  <Upload size={16} />
                  <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageUpload} disabled={uploading} />
                </label>
              </div>
              {uploading && <span className="upload-status">Uploading picture...</span>}
            </div>

            <div className="profile-info-section">
              <div className="row justify-between">
                <h3>My Player Profile ({currentUser.player_id})</h3>
                <button 
                  type="button" 
                  className="btn outline small"
                  onClick={() => setIsEditingOwn(!isEditingOwn)}
                >
                  {isEditingOwn ? "Cancel" : "Edit Profile"}
                </button>
              </div>

              {isEditingOwn ? (
                <form onSubmit={handleSaveOwnProfile} className="form-grid-three">
                  <label>
                    Full Name
                    <input 
                      required 
                      value={ownProfileForm.name} 
                      onChange={(e) => setOwnProfileForm({ ...ownProfileForm, name: e.target.value })} 
                    />
                  </label>
                  <label>
                    Age
                    <input 
                      required 
                      type="number" 
                      min="1" 
                      value={ownProfileForm.age} 
                      onChange={(e) => setOwnProfileForm({ ...ownProfileForm, age: e.target.value })} 
                    />
                  </label>
                  <label>
                    Phone
                    <input 
                      value={ownProfileForm.phone} 
                      onChange={(e) => setOwnProfileForm({ ...ownProfileForm, phone: e.target.value })} 
                    />
                  </label>
                  <label>
                    Email
                    <input 
                      type="email" 
                      value={ownProfileForm.email} 
                      onChange={(e) => setOwnProfileForm({ ...ownProfileForm, email: e.target.value })} 
                    />
                  </label>
                  <label>
                    Preferred Sport
                    <select 
                      value={ownProfileForm.sport_id} 
                      onChange={(e) => setOwnProfileForm({ ...ownProfileForm, sport_id: e.target.value })}
                    >
                      <option value="">Select sport</option>
                      {sports.map((s) => (
                        <option key={s.sports_id} value={s.sports_id}>{s.name}</option>
                      ))}
                    </select>
                  </label>
                  <div className="btn-container-align">
                    <button type="submit" className="btn primary small" disabled={loading}>
                      Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <div className="profile-details-display">
                  <p><strong>Name:</strong> {ownProfileForm.name}</p>
                  <p><strong>Age:</strong> {ownProfileForm.age} years old</p>
                  <p><strong>Phone:</strong> {ownProfileForm.phone || "—"}</p>
                  <p><strong>Email:</strong> {ownProfileForm.email || "—"}</p>
                  <button type="button" className="btn small primary mt-2" onClick={() => viewPlayer(currentUser.player_id)}>
                    View My Statistics
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* --- ANONYMOUS REGISTER SECTION --- */}
      {!currentUser && (
        <section className="card glassmorphism">
          <h3>Register as Player</h3>
          <form className="form-grid" onSubmit={handleRegister}>
            <label>
              Player ID
              <input
                required
                placeholder="e.g. P006"
                value={form.player_id}
                onChange={(e) => setForm({ ...form, player_id: e.target.value })}
              />
            </label>
            <label>
              Full Name
              <input
                required
                placeholder="Enter full name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Age
              <input
                required
                type="number"
                min="1"
                placeholder="Age"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
            </label>
            <label>
              Phone
              <input
                placeholder="Phone number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                placeholder="Email address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label>
              Sport
              <select
                value={form.sports_id}
                onChange={(e) => setForm({ ...form, sports_id: e.target.value })}
              >
                <option value="">Select preferred sport</option>
                {sports.map((s) => (
                  <option key={s.sports_id} value={s.sports_id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn primary" disabled={loading}>
              {loading ? "Registering..." : "Register"}
            </button>
          </form>
        </section>
      )}

      {/* --- PLAYERS SEARCH, FILTER & LIST SECTION --- */}
      <section className="card glassmorphism">
        <div className="directory-header row justify-between items-center">
          <h3>Player Directory</h3>
          
          <div className="filter-controls-row">
            <div className="search-bar">
              <Search className="search-icon" size={18} />
              <input
                placeholder="Search name, sport, team..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            
            <div className="filter-expandable">
              <SlidersHorizontal size={16} />
              <select value={filterSport} onChange={(e) => { setFilterSport(e.target.value); setPage(1); }}>
                <option value="">All Sports</option>
                {sports.map(s => <option key={s.sports_id} value={s.sports_id}>{s.name}</option>)}
              </select>
              <select value={filterTeam} onChange={(e) => { setFilterTeam(e.target.value); setPage(1); }}>
                <option value="">All Teams</option>
                {teams.map(t => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}
              </select>
              <input
                type="number"
                placeholder="Min Age"
                className="small-num-input"
                value={ageMin}
                onChange={(e) => { setAgeMin(e.target.value); setPage(1); }}
              />
              <input
                type="number"
                placeholder="Max Age"
                className="small-num-input"
                value={ageMax}
                onChange={(e) => { setAgeMax(e.target.value); setPage(1); }}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="loading-placeholder">Loading players directory...</div>
        ) : players.length === 0 ? (
          <p className="muted text-center py-4">No players matching the filters were found.</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Player</th>
                  <th>ID</th>
                  <th>Age</th>
                  <th>Phone</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.player_id} className={selectedId === p.player_id ? "active" : ""}>
                    <td>
                      <div className="table-avatar-cell">
                        <div className="avatar-wrapperSmall">
                          {p.image_url ? (
                            <img src={`http://localhost:8000${p.image_url}`} alt="Avatar" className="table-avatar" />
                          ) : (
                            <User size={16} className="text-muted" />
                          )}
                        </div>
                        <span className="font-semibold">{p.name}</span>
                      </div>
                    </td>
                    <td><span className="badge badge-indigo">{p.player_id}</span></td>
                    <td>{p.age} yrs</td>
                    <td>{p.phone || "—"}</td>
                    <td>
                      <button type="button" className="btn small" onClick={() => viewPlayer(p.player_id)}>
                        View Profile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="pagination-bar row justify-between items-center mt-4">
            <span className="pagination-info">
              Showing page {page} of {totalPages} ({total} total players)
            </span>
            <div className="pagination-buttons">
              <button
                type="button"
                className="btn pagination-btn"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <button
                type="button"
                className="btn pagination-btn"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* --- DETAILED PLAYER PROFILE CARD & STATS --- */}
      {detail && (
        <section className="card glassmorphism detailed-profile-card animate-slide-up">
          <div className="detailed-profile-header row justify-between items-start">
            <div className="row items-center gap-4">
              <div className="avatar-wrapperDetail">
                {detail.image_url ? (
                  <img src={`http://localhost:8000${detail.image_url}`} alt={detail.name} className="profile-img-detail" />
                ) : (
                  <User size={48} className="text-purple" />
                )}
              </div>
              <div>
                <h3>{detail.name}</h3>
                <span className="badge badge-indigo">{detail.player_id} &bull; Age {detail.age}</span>
              </div>
            </div>
            
            <div className="contact-badges">
              <div className="contact-badge-item">
                <Mail size={14} />
                <span>{detail.emails.length ? detail.emails.join(", ") : "No email listed"}</span>
              </div>
              <div className="contact-badge-item">
                <Phone size={14} />
                <span>{detail.phone || "No phone listed"}</span>
              </div>
            </div>
          </div>

          <hr className="divider" />

          <div className="profile-relations-grid">
            <div className="relations-column">
              <div className="column-title-row">
                <Activity size={16} className="text-purple" />
                <h4>Sports & Activities</h4>
              </div>
              {detail.sports.length === 0 ? (
                <p className="muted-small">No sports linked to this player.</p>
              ) : (
                <div className="tags-container">
                  {detail.sports.map(s => (
                    <span key={s.sports_id} className="tag tag-purple">{s.name}</span>
                  ))}
                </div>
              )}
            </div>

            <div className="relations-column">
              <div className="column-title-row">
                <Layers size={16} className="text-green" />
                <h4>Assigned Teams</h4>
              </div>
              {detail.teams.length === 0 ? (
                <p className="muted-small">No team assignments found.</p>
              ) : (
                <div className="tags-container">
                  {detail.teams.map(t => (
                    <span key={t.team_id} className="tag tag-green">{t.name} ({t.city || "Club"})</span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <hr className="divider" />

          {/* --- Statistics display --- */}
          <div className="player-stats-section">
            <div className="stats-header-row">
              <Award size={20} className="text-amber" />
              <h4>Player Statistics</h4>
            </div>
            
            {detail.stats ? (
              <div className="stats-box-grid">
                <div className="stat-box">
                  <span className="stat-label">Matches</span>
                  <span className="stat-val">{detail.stats.matches_played}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Goals</span>
                  <span className="stat-val text-blue">{detail.stats.goals}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Assists</span>
                  <span className="stat-val text-green">{detail.stats.assists}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Runs</span>
                  <span className="stat-val text-amber">{detail.stats.runs}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Wickets</span>
                  <span className="stat-val text-rose">{detail.stats.wickets}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Strike Rate</span>
                  <span className="stat-val">{detail.stats.strike_rate}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Average</span>
                  <span className="stat-val">{detail.stats.average}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Yellow Cards</span>
                  <span className="stat-val text-yellow">{detail.stats.yellow_cards}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Red Cards</span>
                  <span className="stat-val text-danger">{detail.stats.red_cards}</span>
                </div>
              </div>
            ) : (
              <p className="muted text-center py-2">No statistics recorded for this player yet.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
