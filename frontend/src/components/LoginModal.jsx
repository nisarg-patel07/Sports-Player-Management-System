import { useState, useEffect } from "react";
import { api } from "../api";
import { LogIn, UserPlus, Shield, User, Eye, EyeOff } from "lucide-react";

export default function LoginModal({ isOpen, onClose, onLoginSuccess }) {
  const [tab, setTab] = useState("login"); // "login" or "register"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Viewer");
  
  // Player specific details for registration
  const [playerId, setPlayerId] = useState("");
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [sportId, setSportId] = useState("");
  const [sportsList, setSportsList] = useState([]);
  
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tab === "register" && role === "Player") {
      api.getSports(1, 100)
        .then((res) => setSportsList(res.data || []))
        .catch(() => {});
    }
  }, [tab, role]);

  if (!isOpen) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.login(username.trim(), password);
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("refresh_token", data.refresh_token);
      localStorage.setItem("role", data.role);
      localStorage.setItem("username", data.username);
      if (data.player_id) {
        localStorage.setItem("player_id", data.player_id);
      } else {
        localStorage.removeItem("player_id");
      }
      onLoginSuccess(data);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to log in.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const payload = {
      username: username.trim(),
      password,
      role,
    };

    if (role === "Player") {
      if (!playerId.trim() || !fullName.trim() || !age) {
        setError("Player ID, Full Name, and Age are required.");
        setLoading(false);
        return;
      }
      payload.player_id = playerId.trim();
      payload.name = fullName.trim();
      payload.age = Number(age);
      payload.phone = phone.trim() || null;
      payload.email = email.trim() || null;
      payload.sports_id = sportId ? Number(sportId) : null;
    }

    try {
      await api.register(payload);
      setSuccess("Account registered! Please log in now.");
      setTab("login");
      setPassword("");
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glassmorphism">
        <div className="modal-header">
          <div className="modal-brand">
            <Shield className="brand-icon" size={28} />
            <h3>Sports Portal</h3>
          </div>
          <button type="button" className="close-btn" onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab-btn ${tab === "login" ? "active" : ""}`}
            onClick={() => {
              setTab("login");
              setError("");
              setSuccess("");
            }}
          >
            <LogIn size={16} /> Sign In
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${tab === "register" ? "active" : ""}`}
            onClick={() => {
              setTab("register");
              setError("");
              setSuccess("");
            }}
          >
            <UserPlus size={16} /> Register
          </button>
        </div>

        {error && <div className="alert error">{error}</div>}
        {success && <div className="alert success">{success}</div>}

        {tab === "login" ? (
          <form onSubmit={handleLogin} className="form-stack">
            <label>
              Username
              <input
                required
                type="text"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label className="password-label">
              Password
              <div className="password-input-wrapper">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button type="submit" className="btn primary full-width" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="form-stack scrollable-form">
            <label>
              Username
              <input
                required
                type="text"
                placeholder="Choose username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label className="password-label">
              Password
              <div className="password-input-wrapper">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <label>
              Role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="Viewer">Viewer (Read-only)</option>
                <option value="Player">Player (Self-profile management)</option>
                <option value="Coach">Coach (Manage players & teams)</option>
                <option value="Admin">Admin (Full privileges)</option>
              </select>
            </label>

            {role === "Player" && (
              <div className="player-extra-fields">
                <h4 className="section-title-small">Player Profile Information</h4>
                <div className="form-grid-two">
                  <label>
                    Player ID
                    <input
                      required
                      placeholder="e.g. P006"
                      value={playerId}
                      onChange={(e) => setPlayerId(e.target.value)}
                    />
                  </label>
                  <label>
                    Full Name
                    <input
                      required
                      placeholder="Enter name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </label>
                  <label>
                    Age
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Age"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      placeholder="Optional"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </label>
                </div>
                <label>
                  Email
                  <input
                    type="email"
                    placeholder="Optional"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Preferred Sport
                  <select value={sportId} onChange={(e) => setSportId(e.target.value)}>
                    <option value="">Select Sport (Optional)</option>
                    {sportsList.map((s) => (
                      <option key={s.sports_id} value={s.sports_id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <button type="submit" className="btn primary full-width" disabled={loading}>
              {loading ? "Registering..." : "Create Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
