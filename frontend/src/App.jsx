import { useState } from "react";
import AdminPage from "./pages/AdminPage";
import PlayerPage from "./pages/PlayerPage";

function App() {
  const [page, setPage] = useState("players");

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <span className="brand-title">Sports Player Management</span>
          <span className="brand-sub">System</span>
        </div>
        <nav>
          <button
            type="button"
            className={`nav-btn ${page === "players" ? "active" : ""}`}
            onClick={() => setPage("players")}
          >
            Player Portal
          </button>
          <button
            type="button"
            className={`nav-btn ${page === "admin" ? "active" : ""}`}
            onClick={() => setPage("admin")}
          >
            Admin
          </button>
        </nav>
      </header>

      <main>{page === "players" ? <PlayerPage /> : <AdminPage />}</main>

      <footer className="footer">
        Sports Player Management System &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
}

export default App;
