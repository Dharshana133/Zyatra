import React, { useState, useMemo } from "react";
import { regionalClimate } from "../data/weather";
import { Line, Bar } from "react-chartjs-2";
import { 
  BarChart2, 
  TrendingUp, 
  Map, 
  CloudRain, 
  Calendar,
  Compass
} from "lucide-react";

export default function Analytics() {
  const [selectedRegion, setSelectedRegion] = useState("Delhi");

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // 1. Regional Climate Chart Data (Temp vs Rainfall)
  const climateChartData = useMemo(() => {
    const climate = regionalClimate[selectedRegion] || regionalClimate["DEFAULT"];
    return {
      labels: months,
      datasets: [
        {
          label: "Avg Temp (°C)",
          data: climate.temps,
          borderColor: "rgba(245, 158, 11, 0.85)", // Amber/Orange
          backgroundColor: "rgba(245, 158, 11, 0.05)",
          yAxisID: "y-temp",
          type: "line",
          tension: 0.35,
          pointRadius: 3
        },
        {
          label: "Avg Rainfall (mm)",
          data: climate.rainfall,
          backgroundColor: "rgba(6, 182, 212, 0.45)", // Cyan/Rain
          borderColor: "rgba(6, 182, 212, 0.8)",
          borderWidth: 1,
          borderRadius: 3,
          yAxisID: "y-rain",
          type: "bar"
        }
      ]
    };
  }, [selectedRegion]);

  const climateOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: "#cbd5e1", font: { family: "Plus Jakarta Sans", size: 10 } } }
    },
    scales: {
      x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
      "y-temp": {
        type: "linear",
        position: "left",
        ticks: { color: "#f59e0b", callback: (val) => `${val}°C` },
        grid: { color: "rgba(255, 255, 255, 0.02)" }
      },
      "y-rain": {
        type: "linear",
        position: "right",
        ticks: { color: "#06b6d4", callback: (val) => `${val}mm` },
        grid: { display: false }
      }
    }
  };

  // 2. Correlation: Rain vs Crowd Volume Chart
  const correlationChartData = useMemo(() => {
    const rainPoints = [0, 20, 50, 100, 150, 200, 300, 400];
    
    // Simulate drop percentage for outdoor sites vs indoor museums
    const outdoorDrop = rainPoints.map(r => {
      if (r === 0) return 100;
      if (r < 30) return 90;
      if (r < 80) return 75;
      if (r < 150) return 55;
      return 35; // Drops to 35% attendance (65% drop)
    });

    const indoorBoost = rainPoints.map(r => {
      if (r === 0) return 100;
      if (r < 30) return 102;
      if (r < 80) return 108;
      if (r < 150) return 112;
      return 116; // Indoor museums see a 16% crowd increase
    });

    return {
      labels: rainPoints.map(r => `${r}mm`),
      datasets: [
        {
          label: "Outdoor Monuments Capacity Rate (%)",
          data: outdoorDrop,
          borderColor: "rgba(239, 68, 68, 0.8)",
          backgroundColor: "rgba(239, 68, 68, 0.05)",
          tension: 0.3,
          fill: true
        },
        {
          label: "Indoor Museums Capacity Rate (%)",
          data: indoorBoost,
          borderColor: "rgba(16, 185, 129, 0.8)",
          backgroundColor: "rgba(16, 185, 129, 0.05)",
          tension: 0.3,
          fill: true
        }
      ]
    };
  }, []);

  // 3. Festival Surge Multipliers comparison
  const festivalComparisonData = {
    labels: ["Weekdays", "Weekends", "Holi Peak", "Ganesh Utsav", "Diwali Festival", "Taj Mahotsav", "Hampi Utsav"],
    datasets: [
      {
        label: "Crowd Scale Factor",
        data: [0.9, 1.4, 1.35, 1.5, 1.6, 1.75, 1.8],
        backgroundColor: [
          "rgba(148, 163, 184, 0.4)",
          "rgba(148, 163, 184, 0.6)",
          "rgba(6, 182, 212, 0.6)",
          "rgba(139, 92, 246, 0.6)",
          "rgba(139, 92, 246, 0.8)",
          "rgba(245, 158, 11, 0.7)",
          "rgba(245, 158, 11, 0.8)"
        ],
        borderColor: "rgba(255, 255, 255, 0.08)",
        borderWidth: 1,
        borderRadius: 4
      }
    ]
  };

  const genericOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: "#cbd5e1", font: { family: "Plus Jakarta Sans", size: 10 } } }
    },
    scales: {
      x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
      y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255, 255, 255, 0.02)" } }
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Title */}
      <div>
        <h2 style={{ fontSize: "1.8rem" }}>Heritage Data Analytics</h2>
        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Explore regional weather datasets and visitor distribution correlations</p>
      </div>

      {/* Grid */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1.1fr 1fr",
        gap: "1.5rem"
      }}>
        {/* Left Side: Climate Analytics */}
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <CloudRain size={18} style={{ color: "var(--secondary)" }} /> Regional Climate Profiles
              </h3>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>100-year temperature vs rainfall average distribution</span>
            </div>
            <select 
              value={selectedRegion} 
              onChange={(e) => setSelectedRegion(e.target.value)}
              style={{
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-color)",
                color: "#fff",
                padding: "0.4rem 0.75rem",
                borderRadius: "4px",
                outline: "none",
                fontSize: "0.8rem",
                cursor: "pointer"
              }}
            >
              {["Delhi", "Uttar Pradesh", "Rajasthan", "Karnataka", "Maharashtra", "Odisha", "Tamil Nadu", "West Bengal"].map(r => (
                <option key={r} value={r} style={{ background: "var(--bg-tertiary)" }}>{r}</option>
              ))}
            </select>
          </div>

          <div style={{ height: "300px", position: "relative" }}>
            <Line data={climateChartData} options={climateOptions} />
          </div>

          <div style={{
            background: "rgba(255, 255, 255, 0.01)",
            border: "1px solid var(--border-color)",
            padding: "0.75rem 1rem",
            borderRadius: "var(--border-radius-sm)",
            fontSize: "0.75rem",
            color: "var(--text-muted)",
            lineHeight: "1.4"
          }}>
            <strong>Dataset Insight (IMD & Climate India):</strong> In India, the South-West Monsoon (Jun–Sept) accounts for over 75% of annual rainfall in Northern and Western regions, creating a tourist low-season. Conversely, Tamil Nadu experiences its peak rain during the North-East Monsoon (Oct–Dec).
          </div>
        </div>

        {/* Right Side: Correlation Analytics */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Rain vs Crowd Correlation */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <TrendingUp size={18} style={{ color: "var(--primary)" }} /> Precipitation vs. Attraction Loads
              </h3>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Impact of daily rainfall volume on visitor counts</span>
            </div>

            <div style={{ height: "180px", position: "relative" }}>
              <Line data={correlationChartData} options={genericOptions} />
            </div>
          </div>

          {/* Holiday Surge Factor */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Calendar size={18} style={{ color: "var(--accent)" }} /> Calendar Events Impact Analysis
              </h3>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Scale multipliers applied to baseline monument traffic during festivals</span>
            </div>

            <div style={{ height: "180px", position: "relative" }}>
              <Bar data={festivalComparisonData} options={genericOptions} />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
