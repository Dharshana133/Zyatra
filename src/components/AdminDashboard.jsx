import React, { useState, useEffect } from "react";
import { monuments } from "../data/monuments";
import { predictCrowdDensity } from "../utils/crowdEngine";
import { 
  BarChart, 
  Activity, 
  AlertTriangle, 
  Users,
  Map as MapIcon,
  TrendingUp
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function AdminDashboard() {
  const [crowdData, setCrowdData] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [totalSimulatedFootfall, setTotalSimulatedFootfall] = useState(0);

  useEffect(() => {
    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const hourStr = now.getHours().toString().padStart(2, "0") + ":00";

    let totalFootfall = 0;
    const currentData = monuments.map(m => {
      const prediction = predictCrowdDensity({
        monumentId: m.id,
        dateStr,
        hourStr
      });
      totalFootfall += prediction.visitorCount;
      return {
        name: m.name,
        city: m.city,
        utilization: prediction.utilization,
        count: Math.round(prediction.visitorCount),
        level: prediction.densityLevel
      };
    });

    // Sort by utilization descending
    currentData.sort((a, b) => b.utilization - a.utilization);
    
    setCrowdData(currentData);
    setTotalSimulatedFootfall(Math.round(totalFootfall));
    
    // Filter critical alerts (> 75% capacity)
    setAlerts(currentData.filter(d => d.utilization > 0.75));
  }, []);

  const top10 = crowdData.slice(0, 10);

  const chartData = {
    labels: top10.map(d => d.name),
    datasets: [
      {
        label: "Live Capacity Utilization (%)",
        data: top10.map(d => Math.round(d.utilization * 100)),
        backgroundColor: top10.map(d => 
          d.utilization > 0.8 ? "rgba(239, 68, 68, 0.8)" : 
          d.utilization > 0.5 ? "rgba(245, 158, 11, 0.8)" : 
          "rgba(16, 185, 129, 0.8)"
        ),
        borderColor: "rgba(255,255,255,0.1)",
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: "#e2e8f0" }
      },
      title: {
        display: true,
        text: "Top 10 Most Crowded Heritage Sites Currently",
        color: "#e2e8f0",
        font: { size: 16 }
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        ticks: { color: "#94a3b8" },
        grid: { color: "rgba(255,255,255,0.05)" }
      },
      x: {
        ticks: { color: "#94a3b8", maxRotation: 45, minRotation: 45 },
        grid: { display: false }
      }
    }
  };

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "1rem" }}>
      <header style={{ marginBottom: "2rem" }}>
        <h2 style={{ fontSize: "1.8rem", fontWeight: "bold", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Activity style={{ color: "var(--primary)" }} /> Tourism Board Admin Dashboard
        </h2>
        <p style={{ color: "var(--text-muted)" }}>Live crowd analytics, density tracking, and proactive capacity management.</p>
      </header>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <MapIcon size={32} style={{ color: "var(--secondary)" }} />
          <div>
            <h4 style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Active Sites Monitored</h4>
            <span style={{ fontSize: "1.5rem", fontWeight: "bold" }}>{monuments.length}</span>
          </div>
        </div>
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <Users size={32} style={{ color: "var(--primary)" }} />
          <div>
            <h4 style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Current Live Footfall</h4>
            <span style={{ fontSize: "1.5rem", fontWeight: "bold" }}>{totalSimulatedFootfall.toLocaleString()}</span>
          </div>
        </div>
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <AlertTriangle size={32} style={{ color: "var(--danger)" }} />
          <div>
            <h4 style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Critical Crowd Alerts</h4>
            <span style={{ fontSize: "1.5rem", fontWeight: "bold", color: alerts.length > 0 ? "var(--danger)" : "var(--success)" }}>
              {alerts.length}
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem" }}>
        
        {/* Main Chart */}
        <div className="glass-panel" style={{ flex: "2 1 600px", padding: "1.5rem", minHeight: "400px" }}>
          <Bar data={chartData} options={chartOptions} />
        </div>

        {/* Alerts Sidebar */}
        <div className="glass-panel" style={{ flex: "1 1 300px", padding: "1.5rem", display: "flex", flexDirection: "column" }}>
          <h3 style={{ fontSize: "1.2rem", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "0.75rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--danger)" }}>
            <TrendingUp size={18} /> Capacity Alerts
          </h3>
          
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {alerts.length === 0 ? (
              <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "2rem 0" }}>
                <Activity size={24} style={{ margin: "0 auto 0.5rem auto", opacity: 0.5 }} />
                <p>No critical crowding detected.</p>
                <p style={{ fontSize: "0.8rem" }}>All heritage sites are operating within safe capacity limits.</p>
              </div>
            ) : (
              alerts.map((a, i) => (
                <div key={i} style={{ 
                  background: "rgba(239, 68, 68, 0.1)", 
                  borderLeft: "3px solid var(--danger)", 
                  padding: "0.75rem",
                  borderRadius: "4px"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.25rem" }}>
                    <strong>{a.name}</strong>
                    <span style={{ fontSize: "0.75rem", background: "var(--danger)", color: "#fff", padding: "0.1rem 0.4rem", borderRadius: "10px" }}>
                      {Math.round(a.utilization * 100)}%
                    </span>
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    {a.city} • {a.count} active visitors
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
