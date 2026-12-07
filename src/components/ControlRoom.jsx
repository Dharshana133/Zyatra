import React, { useState, useMemo } from "react";
import { monuments } from "../data/monuments";
import { predictCrowdDensity, predictDailyCrowdVolume } from "../utils/crowdEngine";
import { 
  Users, 
  Clock, 
  ShieldAlert, 
  Thermometer, 
  CloudRain, 
  Sun, 
  AlertTriangle, 
  TrendingUp, 
  Landmark, 
  Compass, 
  Info,
  Calendar,
  Ticket
} from "lucide-react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function ControlRoom({ 
  selectedDate, 
  setSelectedDate, 
  selectedMonumentId, 
  setSelectedMonumentId, 
  simulationModifiers 
}) {
  
  const selectedMonument = useMemo(() => {
    return monuments.find(m => m.id === selectedMonumentId) || monuments[0];
  }, [selectedMonumentId]);

  const [monumentStats, setMonumentStats] = useState([]);
  const [chartData, setChartData] = useState({ labels: [], datasets: [] });
  const [currentPredict, setCurrentPredict] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchStats() {
      const stats = [];
      for (const monument of monuments) {
        const density = await predictCrowdDensity({
          monumentId: monument.id,
          dateStr: selectedDate,
          hourStr: "12:00",
          simulationModifiers
        });
        const dailyVolume = await predictDailyCrowdVolume(monument.id, selectedDate, simulationModifiers);
        stats.push({
          id: monument.id,
          name: monument.name,
          city: monument.city,
          state: monument.state,
          coordinates: monument.coordinates,
          middayDensity: density,
          dailyVolume
        });
      }
      if (isMounted) setMonumentStats(stats);
    }
    fetchStats();
    return () => { isMounted = false; };
  }, [selectedDate, simulationModifiers]);

  const activeAlerts = useMemo(() => {
    return monumentStats.filter(stat => stat.middayDensity.densityLevel === "Critical");
  }, [monumentStats]);

  const totalDailyVisitors = useMemo(() => {
    return monumentStats.reduce((acc, stat) => acc + stat.dailyVolume.totalDailyEstimatedVisitors, 0);
  }, [monumentStats]);

  // Calculate prediction data for Chart and current Predict
  useEffect(() => {
    let isMounted = true;
    async function fetchChart() {
      const hours = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];
      const visitorCounts = [];
      for (const h of hours) {
        const p = await predictCrowdDensity({
          monumentId: selectedMonument.id,
          dateStr: selectedDate,
          hourStr: h,
          simulationModifiers
        });
        visitorCounts.push(p.visitorCount);
      }

      const isClosed = visitorCounts.every(v => v === 0);

      const currPredict = await predictCrowdDensity({
        monumentId: selectedMonument.id,
        dateStr: selectedDate,
        hourStr: "12:00",
        simulationModifiers
      });

      if (isMounted) {
        setChartData({
          labels: hours,
          datasets: [
            {
              label: isClosed ? "Closed Today" : "Predicted Hourly Crowds",
              data: visitorCounts,
              borderColor: isClosed ? "#64748b" : "rgba(139, 92, 246, 0.85)",
              backgroundColor: isClosed ? "rgba(100, 116, 139, 0.05)" : "rgba(139, 92, 246, 0.1)",
              tension: 0.4,
              fill: true,
              pointBackgroundColor: "rgba(139, 92, 246, 1)",
              pointBorderColor: "#fff",
              pointRadius: 5,
              pointHoverRadius: 7,
            },
            {
              label: "Hourly Safe Limit",
              data: Array(hours.length).fill(Math.round(selectedMonument.capacity * 0.15)),
              borderColor: "rgba(239, 68, 68, 0.5)",
              borderWidth: 2,
              borderDash: [5, 5],
              pointRadius: 0,
              fill: false,
              labelColor: "red"
            }
          ]
        });
        setCurrentPredict(currPredict);
      }
    }
    fetchChart();
    return () => { isMounted = false; };
  }, [selectedMonument, selectedDate, simulationModifiers]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#cbd5e1",
          font: { family: "Plus Jakarta Sans", size: 11 }
        }
      },
      tooltip: {
        backgroundColor: "rgba(15, 17, 26, 0.95)",
        titleColor: "#f8fafc",
        bodyColor: "#cbd5e1",
        borderColor: "rgba(255, 255, 255, 0.1)",
        borderWidth: 1,
        titleFont: { family: "Outfit", size: 13 },
        bodyFont: { family: "Plus Jakarta Sans", size: 12 }
      }
    },
    scales: {
      x: {
        ticks: { color: "#94a3b8", font: { size: 10 } },
        grid: { color: "rgba(255, 255, 255, 0.03)" }
      },
      y: {
        ticks: { color: "#94a3b8", font: { size: 10 } },
        grid: { color: "rgba(255, 255, 255, 0.03)" }
      }
    }
  };

  // Weather icons helper
  const getWeatherIcon = (cond) => {
    switch (cond) {
      case "Heavy Monsoon":
      case "Showers":
      case "Light Drizzle":
        return <CloudRain size={20} style={{ color: "var(--secondary)" }} />;
      case "Hot & Sunny":
      case "Heat Wave":
        return <Sun size={20} style={{ color: "var(--accent)" }} />;
      default:
        return <Sun size={20} style={{ color: "var(--success)" }} />;
    }
  };

  // Calculate coordinates mapping for customized SVG India map
  // Grid range: x: 0-400, y: 0-450
  const getMapCoordinates = (lat, lng) => {
    // Map latitude (8 to 36 North) and longitude (68 to 97 East) onto our 400x450 canvas
    const x = ((lng - 68) / (97 - 68)) * 340 + 30;
    const y = 430 - ((lat - 8) / (36 - 8)) * 380;
    return { x, y };
  };

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Header and Date Selector */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h2 style={{ fontSize: "1.8rem" }}>Control Room</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Real-time crowding intelligence, capacity alerts and meteorology forecasts</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }} className="glass-panel">
          <Calendar size={16} style={{ color: "var(--primary)", marginLeft: "1rem" }} />
          <input 
            type="date" 
            value={selectedDate} 
            onChange={(e) => setSelectedDate(e.target.value)} 
            min="2026-01-01"
            max="2030-12-31"
            style={{
              background: "transparent",
              color: "var(--text-primary)",
              border: "none",
              padding: "0.75rem 1rem",
              outline: "none",
              fontSize: "0.9rem",
              fontWeight: "600",
              cursor: "pointer"
            }}
          />
        </div>
      </div>

      {/* Top Level Metric Cards */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "1rem"
      }}>
        <div className="glass-panel" style={{ padding: "1.25rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ background: "rgba(139, 92, 246, 0.1)", padding: "0.75rem", borderRadius: "50%" }}>
            <Users size={24} style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Predicted Daily Tourists</span>
            <h3 style={{ fontSize: "1.6rem", fontWeight: "700" }}>{totalDailyVisitors.toLocaleString()}</h3>
            <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Across 16 sites today</span>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: "1.25rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ 
            background: activeAlerts.length > 0 ? "rgba(239, 68, 68, 0.1)" : "rgba(16, 185, 129, 0.1)", 
            padding: "0.75rem", 
            borderRadius: "50%" 
          }}>
            <ShieldAlert size={24} style={{ color: activeAlerts.length > 0 ? "var(--danger)" : "var(--success)" }} />
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Capacity Alerts</span>
            <h3 style={{ fontSize: "1.6rem", fontWeight: "700" }}>{activeAlerts.length}</h3>
            <span style={{ fontSize: "0.7rem", color: activeAlerts.length > 0 ? "var(--danger)" : "var(--success)" }}>
              {activeAlerts.length > 0 ? "Mitigation steps needed" : "All sites within limits"}
            </span>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: "1.25rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ background: "rgba(6, 182, 212, 0.1)", padding: "0.75rem", borderRadius: "50%" }}>
            <Clock size={24} style={{ color: "var(--secondary)" }} />
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Avg. Queue Wait Time</span>
            <h3 style={{ fontSize: "1.6rem", fontWeight: "700" }}>
              {activeAlerts.length > 0 ? "42 mins" : "18 mins"}
            </h3>
            <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
              {activeAlerts.length > 0 ? "Spikes at critical spots" : "Fluid crowd flows"}
            </span>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: "1.25rem", display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ background: "rgba(245, 158, 11, 0.1)", padding: "0.75rem", borderRadius: "50%" }}>
            <TrendingUp size={24} style={{ color: "var(--accent)" }} />
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Active Simulations</span>
            <h3 style={{ fontSize: "1.6rem", fontWeight: "700" }}>
              {Object.values(simulationModifiers).filter(Boolean).length || 0}
            </h3>
            <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Admin configurations in effect</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Map Visualizer vs Detail Graph Panel */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1.1fr 1fr",
        gap: "1.5rem",
        minHeight: "520px"
      }}>
        {/* Geographic Map Card */}
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem", position: "relative" }}>
          <div>
            <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Compass size={18} style={{ color: "var(--secondary)" }} /> 
              Regional Heritage Map
            </h3>
            <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>Interactive spatial network of major historical monuments. Color glows reflect predicted midday crowding.</span>
          </div>

          {/* SVG Canvas Map */}
          <div style={{
            flexGrow: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(255,255,255,0.01)",
            borderRadius: "var(--border-radius-sm)",
            border: "1px solid rgba(255,255,255,0.02)",
            position: "relative",
            minHeight: "380px"
          }}>
            {/* Grid background overlay */}
            <div style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              backgroundImage: "linear-gradient(rgba(255,255,255,0.01) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.01) 1px, transparent 1px)",
              backgroundSize: "20px 20px"
            }} />

            <svg viewBox="0 0 400 450" style={{ width: "95%", height: "95%", position: "relative", zIndex: 1 }}>
              {/* Stylized Abstract India Outline */}
              <polygon
                points="180,50 200,65 240,60 250,30 270,45 260,85 270,120 310,135 330,165 370,175 350,195 310,210 330,250 290,250 270,290 230,280 200,320 180,360 170,400 160,430 180,440 150,420 135,395 125,350 110,330 90,300 70,270 50,255 60,230 80,205 105,195 100,165 90,135 110,105 130,95 140,85 155,75"
                fill="rgba(15, 23, 42, 0.4)"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Plot Coordinates & Lines */}
              {monumentStats.map((stat) => {
                const { x, y } = getMapCoordinates(stat.coordinates.lat, stat.coordinates.lng);
                const isSelected = stat.id === selectedMonumentId;
                const activeColor = stat.middayDensity.statusColor;
                
                return (
                  <g key={stat.id} onClick={() => setSelectedMonumentId(stat.id)} style={{ cursor: "pointer" }}>
                    {/* Glowing outer ring */}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 10 : 6}
                      fill="transparent"
                      stroke={activeColor}
                      strokeWidth={2}
                      opacity={0.8}
                      style={{
                        animation: isSelected ? "pulseGlow 1.5s infinite" : "none"
                      }}
                    />
                    {/* Core Point */}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 5 : 3.5}
                      fill={activeColor}
                    />
                    {/* Interactive label trigger */}
                    {isSelected && (
                      <g>
                        <rect
                          x={x + 10}
                          y={y - 12}
                          width={stat.name.length * 7 + 12}
                          height={20}
                          rx={4}
                          fill="rgba(15, 17, 26, 0.95)"
                          stroke="rgba(255,255,255,0.15)"
                          strokeWidth={0.5}
                        />
                        <text
                          x={x + 16}
                          y={y + 2}
                          fill="#fff"
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="Plus Jakarta Sans"
                        >
                          {stat.name}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Monument Detail & Chart Card */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Real-time Predictions Panel */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <span style={{
                  fontSize: "0.7rem",
                  color: "var(--secondary)",
                  background: "rgba(6, 182, 212, 0.1)",
                  padding: "0.2rem 0.6rem",
                  borderRadius: "10px",
                  fontWeight: "bold",
                  textTransform: "uppercase"
                }}>{selectedMonument.category}</span>
                <h3 style={{ fontSize: "1.4rem", marginTop: "0.3rem" }}>{selectedMonument.name}</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>{selectedMonument.city}, {selectedMonument.state}</p>
              </div>

              {/* UNESCO Status */}
              {selectedMonument.unesco && (
                <span style={{
                  border: "1px solid var(--accent)",
                  color: "var(--accent)",
                  fontSize: "0.65rem",
                  padding: "0.15rem 0.5rem",
                  borderRadius: "4px",
                  fontWeight: "700"
                }}>UNESCO Heritage</span>
              )}
            </div>

            {/* Quick Weather & Capacity Bar */}
            {currentPredict ? (() => {
              const isClosed = currentPredict.densityLevel === "Closed";

              return (
                <>
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "1.2fr 1fr",
                    gap: "1rem",
                    background: "rgba(255, 255, 255, 0.02)",
                    padding: "1rem",
                    borderRadius: "var(--border-radius-sm)",
                    border: "1px solid var(--border-color)"
                  }}>
                    {/* Visitor Volume & Status */}
                    <div>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600" }}>Live Status Indicator (12:00 PM)</span>
                      <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", marginTop: "0.2rem" }}>
                        <h4 style={{ fontSize: "1.2rem", fontWeight: "700", color: currentPredict.statusColor }}>
                          {isClosed ? "CLOSED" : currentPredict.densityLevel}
                        </h4>
                        {!isClosed && (
                          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                            ({currentPredict.visitorCount} visitors/hr)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Meteorological Forecast */}
                    <div>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600" }}>Weather Forecast</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.25rem" }}>
                        {getWeatherIcon(currentPredict.weather.condition)}
                        <div>
                          <span style={{ fontSize: "0.8rem", fontWeight: "600", color: "#fff" }}>
                            {currentPredict.weather.temp}°C
                          </span>
                          <span style={{ fontSize: "0.65rem", display: "block", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {currentPredict.weather.condition}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Overcapacity warning if critical */}
                  {currentPredict.densityLevel === "Critical" && (
                    <div style={{
                      background: "rgba(239, 68, 68, 0.15)",
                      border: "1px solid var(--danger)",
                      borderRadius: "var(--border-radius-sm)",
                      padding: "0.75rem",
                      display: "flex",
                      gap: "0.75rem",
                      alignItems: "center"
                    }}>
                      <AlertTriangle size={18} style={{ color: "var(--danger)", flexShrink: 0 }} />
                      <span style={{ fontSize: "0.75rem", color: "var(--text-primary)" }}>
                        <strong>Density Surge Detected:</strong> Crowd exceeds standard carrying limits. Reroute recommendation engine is active.
                      </span>
                    </div>
                  )}

                  {/* Hourly Chart */}
                  <div style={{ height: "180px", position: "relative" }}>
                    <Line data={chartData} options={chartOptions} />
                  </div>

                  {/* Factors impacting today's crowd */}
                  <div>
                    <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600", display: "block", marginBottom: "0.4rem" }}>
                      Influencing Data Inputs
                    </span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                      {currentPredict.activeFactors.map((factor, idx) => (
                        <span key={idx} style={{
                          fontSize: "0.65rem",
                          background: "rgba(255, 255, 255, 0.05)",
                          border: "1px solid var(--border-color)",
                          padding: "0.25rem 0.5rem",
                          borderRadius: "4px",
                          color: "var(--text-secondary)"
                        }}>{factor}</span>
                      ))}
                    </div>
                  </div>

                  {/* Historical Significance and Rules */}
                  <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: "1rem" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <Landmark size={14} style={{ color: "var(--primary)" }} /> Historical Context
                    </span>
                    <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.3rem", lineHeight: "1.4" }}>
                      {selectedMonument.historicalSignificance}
                    </p>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.6rem", fontSize: "0.7rem" }}>
                      <span style={{ color: "var(--text-muted)" }}>
                        Era: <strong style={{ color: "#fff" }}>{selectedMonument.era}</strong>
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        Capacity Cap: <strong style={{ color: "#fff" }}>{selectedMonument.capacity.toLocaleString()} / day</strong>
                      </span>
                    </div>
                  </div>
                </>
              );
            })() : (
              <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", padding: "1rem" }}>
                Loading live predictions...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
