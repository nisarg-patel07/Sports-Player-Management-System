let BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
if (BASE && !BASE.endsWith("/api") && !BASE.endsWith("/api/")) {
  BASE = BASE.replace(/\/$/, "") + "/api";
}


async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...options.headers },
      ...options,
    });
  } catch {
    throw new Error(
      "Cannot reach the backend. Start it with: uvicorn server:app --reload --port 8000"
    );
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const msg =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(", ")
          : "Request failed";
    throw new Error(msg);
  }
  return data;
}

export const api = {
  getSports: () => request("/sports"),
  createSport: (body) => request("/sports", { method: "POST", body: JSON.stringify(body) }),
  deleteSport: (id) => request(`/sports/${id}`, { method: "DELETE" }),

  getPlayers: () => request("/players"),
  getPlayer: (id) => request(`/players/${id}`),
  createPlayer: (body) => request("/players", { method: "POST", body: JSON.stringify(body) }),
  updatePlayer: (id, body) =>
    request(`/players/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deletePlayer: (id) => request(`/players/${id}`, { method: "DELETE" }),

  getTeams: () => request("/teams"),
  createTeam: (body) => request("/teams", { method: "POST", body: JSON.stringify(body) }),
  deleteTeam: (id) => request(`/teams/${id}`, { method: "DELETE" }),

  getCoaches: () => request("/coaches"),
  createCoach: (body) => request("/coaches", { method: "POST", body: JSON.stringify(body) }),
  deleteCoach: (id) => request(`/coaches/${id}`, { method: "DELETE" }),

  getMatches: () => request("/matches"),
  createMatch: (body) => request("/matches", { method: "POST", body: JSON.stringify(body) }),
  deleteMatch: (id) => request(`/matches/${id}`, { method: "DELETE" }),
};
