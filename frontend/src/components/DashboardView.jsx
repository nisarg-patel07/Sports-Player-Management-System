import { useEffect, useState } from "react";
import { api } from "../api";
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  Legend, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  LineChart, 
  Line 
} from "recharts";
import { Users, Trophy, Activity, Award, Calendar, Loader } from "lucide-react";

const COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4", "#f43f5e", "#14b8a6"];

export default function DashboardView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError("");
      const analytics = await api.getAnalytics();
      setData(analytics);
    } catch (err) {
      setError(err.message || "Failed to load dashboard analytics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="loader-container">
        <Loader className="spinner" size={40} />
        <p>Loading analytics dashboard...</p>
      </div>
    );
  }

  if (error) {
    return <div className="alert error">{error}</div>;
  }

  if (!data) return null;

  const { totals, pie_data, bar_data, line_data } = data;

  return (
    <div className="dashboard-view">
      <div className="dashboard-grid-cards">
        <div className="dashboard-card border-blue">
          <div className="card-info">
            <span className="card-label">Total Players</span>
            <h4 className="card-value">{totals.players}</h4>
          </div>
          <Users size={32} className="card-icon text-blue" />
        </div>

        <div className="dashboard-card border-green">
          <div className="card-info">
            <span className="card-label">Total Teams</span>
            <h4 className="card-value">{totals.teams}</h4>
          </div>
          <Trophy size={32} className="card-icon text-green" />
        </div>

        <div className="dashboard-card border-purple">
          <div className="card-info">
            <span className="card-label">Total Sports</span>
            <h4 className="card-value">{totals.sports}</h4>
          </div>
          <Activity size={32} className="card-icon text-purple" />
        </div>

        <div className="dashboard-card border-amber">
          <div className="card-info">
            <span className="card-label">Total Coaches</span>
            <h4 className="card-value">{totals.coaches}</h4>
          </div>
          <Award size={32} className="card-icon text-amber" />
        </div>

        <div className="dashboard-card border-rose">
          <div className="card-info">
            <span className="card-label">Total Matches</span>
            <h4 className="card-value">{totals.matches}</h4>
          </div>
          <Calendar size={32} className="card-icon text-rose" />
        </div>
      </div>

      <div className="dashboard-charts-grid">
        {/* Pie Chart: Sports Popularity */}
        <div className="chart-card glassmorphism">
          <h3>Players per Sport</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={pie_data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                >
                  {pie_data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar Chart: Player Performance */}
        <div className="chart-card glassmorphism">
          <h3>Player Leaderboard (Top 10)</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={bar_data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Bar dataKey="goals" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Goals" />
                <Bar dataKey="assists" fill="#10b981" radius={[4, 4, 0, 0]} name="Assists" />
                <Bar dataKey="runs" fill="#eab308" radius={[4, 4, 0, 0]} name="Runs" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Line Chart: Matches Over Time */}
        <div className="chart-card glassmorphism full-width-chart">
          <h3>Matches Timeline</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={line_data} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: "8px", color: "#f8fafc" }}
                />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#8b5cf6" 
                  strokeWidth={3} 
                  activeDot={{ r: 8 }} 
                  name="Matches"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
