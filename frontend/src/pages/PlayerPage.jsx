import { useEffect, useState } from "react";
import { api } from "../api";

export default function PlayerPage() {
  const [sports, setSports] = useState([]);
  const [players, setPlayers] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    player_id: "",
    name: "",
    age: "",
    phone: "",
    email: "",
    sports_id: "",
  });

  const loadData = async () => {
    try {
      const [sportsList, playerList] = await Promise.all([
        api.getSports(),
        api.getPlayers(),
      ]);
      setSports(sportsList);
      setPlayers(playerList);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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

  return (
    <div className="page">
      <div className="page-header">
        <h2>Player Portal</h2>
        <p>Register as a player or browse the player directory.</p>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <section className="card">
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
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
            />
          </label>
          <label>
            Phone
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label>
            Email
            <input
              type="email"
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
              <option value="">Select sport (optional)</option>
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

      <section className="card">
        <h3>Player Directory</h3>
        {players.length === 0 ? (
          <p className="muted">No players registered yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Age</th>
                <th>Phone</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.player_id} className={selectedId === p.player_id ? "active" : ""}>
                  <td>{p.player_id}</td>
                  <td>{p.name}</td>
                  <td>{p.age}</td>
                  <td>{p.phone || "—"}</td>
                  <td>
                    <button type="button" className="btn small" onClick={() => viewPlayer(p.player_id)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {detail && (
          <div className="detail-box">
            <h4>{detail.name} — Details</h4>
            <p>
              <strong>Emails:</strong> {detail.emails.length ? detail.emails.join(", ") : "None"}
            </p>
            <p>
              <strong>Sports:</strong>{" "}
              {detail.sports.length ? detail.sports.map((s) => s.name).join(", ") : "None"}
            </p>
            <p>
              <strong>Teams:</strong>{" "}
              {detail.teams.length ? detail.teams.map((t) => t.name).join(", ") : "None"}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
