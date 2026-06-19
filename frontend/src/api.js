let BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
if (BASE && !BASE.endsWith("/api") && !BASE.endsWith("/api/")) {
  BASE = BASE.replace(/\/$/, "") + "/api";
}

async function request(path, options = {}) {
  let res;
  const headers = { ...options.headers };
  
  // Automatically inject bearer token if present
  const token = localStorage.getItem("access_token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // Set Content-Type to application/json by default, UNLESS we are sending FormData
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error(
      "Cannot reach the backend. Make sure it is running on port 8000."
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
  // Auth
  login: (username, password) => 
    request("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  
  register: (body) => 
    request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  
  refresh: (refreshToken) => 
    request("/auth/refresh", { method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) }),
  
  logout: () => 
    request("/auth/logout", { method: "POST" }),

  // Sports
  getSports: (page = 1, limit = 10) => request(`/sports?page=${page}&limit=${limit}`),
  createSport: (body) => request("/sports", { method: "POST", body: JSON.stringify(body) }),
  deleteSport: (id) => request(`/sports/${id}`, { method: "DELETE" }),

  // Players
  getPlayers: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append("search", params.search);
    if (params.age_min) query.append("age_min", params.age_min);
    if (params.age_max) query.append("age_max", params.age_max);
    if (params.sport_id) query.append("sport_id", params.sport_id);
    if (params.team_id) query.append("team_id", params.team_id);
    query.append("page", params.page || 1);
    query.append("limit", params.limit || 10);
    return request(`/players?${query.toString()}`);
  },
  getPlayer: (id) => request(`/players/${id}`),
  createPlayer: (body) => request("/players", { method: "POST", body: JSON.stringify(body) }),
  updatePlayer: (id, body) =>
    request(`/players/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deletePlayer: (id) => request(`/players/${id}`, { method: "DELETE" }),
  
  // Image Upload
  uploadImage: (id, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request(`/players/${id}/upload-image`, {
      method: "POST",
      body: formData,
    });
  },

  // Player Stats
  getPlayerStats: (id) => request(`/players/${id}/stats`),
  createPlayerStats: (id, body) => request(`/players/${id}/stats`, { method: "POST", body: JSON.stringify(body) }),
  updatePlayerStats: (id, body) => request(`/players/${id}/stats`, { method: "PUT", body: JSON.stringify(body) }),
  deletePlayerStats: (id) => request(`/players/${id}/stats`, { method: "DELETE" }),

  // Teams
  getTeams: (page = 1, limit = 10) => request(`/teams?page=${page}&limit=${limit}`),
  createTeam: (body) => request("/teams", { method: "POST", body: JSON.stringify(body) }),
  deleteTeam: (id) => request(`/teams/${id}`, { method: "DELETE" }),
  getTeamPlayers: (id) => request(`/teams/${id}/players`),
  assignPlayerToTeam: (teamId, body) => request(`/teams/${teamId}/players`, { method: "POST", body: JSON.stringify(body) }),
  removePlayerFromTeam: (teamId, playerId) => request(`/teams/${teamId}/players/${playerId}`, { method: "DELETE" }),

  // Coaches
  getCoaches: (page = 1, limit = 10) => request(`/coaches?page=${page}&limit=${limit}`),
  createCoach: (body) => request("/coaches", { method: "POST", body: JSON.stringify(body) }),
  deleteCoach: (id) => request(`/coaches/${id}`, { method: "DELETE" }),

  // Matches
  getMatches: (page = 1, limit = 10) => request(`/matches?page=${page}&limit=${limit}`),
  createMatch: (body) => request("/matches", { method: "POST", body: JSON.stringify(body) }),
  updateMatch: (id, body) => request(`/matches/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteMatch: (id) => request(`/matches/${id}`, { method: "DELETE" }),
  getMatchPlayers: (id) => request(`/matches/${id}/players`),
  addMatchPlayer: (matchId, body) => request(`/matches/${matchId}/players`, { method: "POST", body: JSON.stringify(body) }),
  removeMatchPlayer: (matchId, playerId) => request(`/matches/${matchId}/players/${playerId}`, { method: "DELETE" }),

  // Analytics
  getAnalytics: () => request("/dashboard/analytics")
};
