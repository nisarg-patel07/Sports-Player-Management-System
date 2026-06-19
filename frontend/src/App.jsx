import { useState, useEffect } from "react";
import AdminPage from "./pages/AdminPage";
import PlayerPage from "./pages/PlayerPage";
import LoginModal from "./components/LoginModal";
import DashboardView from "./components/DashboardView";
import { LogIn, LogOut, User, Shield, BarChart3, Users } from "lucide-react";
import { api } from "./api";

function App() {
  const [page, setPage] = useState("players"); // "players", "admin", "dashboard"
  const [user, setUser] = useState(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  // Load user session on mount
  useEffect(() => {
    const username = localStorage.getItem("username");
    const role = localStorage.getItem("role");
    const player_id = localStorage.getItem("player_id");
    const token = localStorage.getItem("access_token");

    if (token && username && role) {
      setUser({ username, role, player_id });
    }
  }, []);

  const handleLoginSuccess = (data) => {
    setUser({
      username: data.username,
      role: data.role,
      player_id: data.player_id
    });
    
    // Redirect appropriately based on role
    if (data.role === "Admin") {
      setPage("dashboard");
    } else if (data.role === "Coach") {
      setPage("admin");
    } else {
      setPage("players");
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    localStorage.clear();
    setUser(null);
    setPage("players");
  };

  const canAccessAdmin = user && (user.role === "Admin" || user.role === "Coach");
  const canAccessDashboard = user && user.role === "Admin";

  return (
    <div className="app">
      <header className="navbar glassmorphism">
        <div className="brand">
          <Shield className="brand-logo text-purple" size={24} />
          <div className="brand-text">
            <span className="brand-title">Sports Manager</span>
            <span className="brand-sub">Pro</span>
          </div>
        </div>
        
        <nav className="nav-links">
          <button
            type="button"
            className={`nav-btn ${page === "players" ? "active" : ""}`}
            onClick={() => setPage("players")}
          >
            <Users size={16} /> Player Portal
          </button>

          {canAccessAdmin && (
            <button
              type="button"
              className={`nav-btn ${page === "admin" ? "active" : ""}`}
              onClick={() => setPage("admin")}
            >
              <Shield size={16} /> Admin Portal
            </button>
          )}

          {canAccessDashboard && (
            <button
              type="button"
              className={`nav-btn ${page === "dashboard" ? "active" : ""}`}
              onClick={() => setPage("dashboard")}
            >
              <BarChart3 size={16} /> Analytics
            </button>
          )}
        </nav>

        <div className="auth-section">
          {user ? (
            <div className="user-badge-container">
              <div className="user-badge">
                <User size={14} className="user-badge-icon" />
                <div className="user-details">
                  <span className="username">{user.username}</span>
                  <span className="role">{user.role}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn small danger logout-btn"
                onClick={handleLogout}
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn primary login-trigger-btn"
              onClick={() => setIsLoginOpen(true)}
            >
              <LogIn size={16} /> Sign In
            </button>
          )}
        </div>
      </header>

      <main className="container animate-fade-in">
        {page === "players" && <PlayerPage currentUser={user} />}
        {page === "admin" && canAccessAdmin && <AdminPage currentUser={user} />}
        {page === "dashboard" && canAccessDashboard && <DashboardView />}
      </main>

      <footer className="footer glassmorphism">
        Sports Player Management System &copy; {new Date().getFullYear()} &bull; Production Portfolio Upgrade
      </footer>

      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />
    </div>
  );
}

export default App;
