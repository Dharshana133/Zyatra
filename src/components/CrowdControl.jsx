import React, { useState, useMemo, useEffect } from "react";
import { monuments } from "../data/monuments";
import { predictCrowdDensity } from "../utils/crowdEngine";
import { 
  ShieldAlert, 
  Settings, 
  Terminal, 
  RefreshCw, 
  Activity, 
  Check, 
  ArrowRight,
  Info,
  Sliders,
  Sparkles
} from "lucide-react";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend
} from 'chart.js';

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend
);

export default function CrowdControl({ 
  selectedDate, 
  simulationModifiers, 
  setSimulationModifiers 
}) {
  const [logMessages, setLogMessages] = useState([
    { time: "10:10:00", text: "Zyatra Crowd Mitigation Core Engine Initialized.", type: "system" },
    { time: "10:10:05", text: "Standard monitoring active. 16 heritage nodes reporting green.", type: "success" }
  ]);
  const [selectedMonId, setSelectedMonId] = useState("taj_mahal");

  const selectedMonObj = useMemo(() => {
    return monuments.find(m => m.id === selectedMonId) || monuments[0];
  }, [selectedMonId]);

  // Log events when modifiers change
  useEffect(() => {
    const time = new Date().toLocaleTimeString();
    
    if (simulationModifiers.forceSurge) {
      addLog(`CRITICAL: Simulated nationwide festival peak triggered. Tourist index surging up to 1.9x!`, "warning");
    } else if (simulationModifiers.forceRain) {
      addLog(`WEATHER: Heavy Monsoon rainstorm active. Shifting crowds to indoor galleries.`, "info");
    } else if (simulationModifiers.forceHeatWave) {
      addLog(`METEO: Scorching summer Heat Wave active (>43°C). Noon visitation projected to drop 50%.`, "info");
    }

    // Mitigation logs
    if (simulationModifiers.activeMitigations.includes("slot_booking")) {
      addLog(`POLICY ENABLED: Booking Slot Caps activated. Restricting entry to 75% of maximum carrying capacity.`, "policy");
    }
    if (simulationModifiers.activeMitigations.includes("off_peak_discount")) {
      addLog(`POLICY ENABLED: Off-Peak Dynamic Pricing active. Shifting midday spikes (-20%) to early morning & evening.`, "policy");
    }
    if (simulationModifiers.activeMitigations.includes("dynamic_rerouting")) {
      addLog(`POLICY ENABLED: Route Diversion active. Diverting 22% of inbound tourists to secondary regional hubs.`, "policy");
    }
  }, [simulationModifiers]);

  const addLog = (text, type = "info") => {
    const timeStr = new Date().toLocaleTimeString();
    setLogMessages(prev => [{ time: timeStr, text, type }, ...prev].slice(0, 30));
  };

  const toggleModifier = (key) => {
    setSimulationModifiers(prev => {
      const updated = { ...prev };
      if (key === "forceSurge") {
        updated.forceSurge = !prev.forceSurge;
        if (updated.forceSurge) {
          updated.forceRain = false;
          updated.forceHeatWave = false;
        }
      } else if (key === "forceRain") {
        updated.forceRain = !prev.forceRain;
        if (updated.forceRain) {
          updated.forceSurge = false;
          updated.forceHeatWave = false;
        }
      } else if (key === "forceHeatWave") {
        updated.forceHeatWave = !prev.forceHeatWave;
        if (updated.forceHeatWave) {
          updated.forceSurge = false;
          updated.forceRain = false;
        }
      }
      return updated;
    });
  };

  const toggleMitigation = (policyId) => {
    setSimulationModifiers(prev => {
      const isAlreadyActive = prev.activeMitigations.includes(policyId);
      const updatedMitigations = isAlreadyActive 
        ? prev.activeMitigations.filter(id => id !== policyId)
        : [...prev.activeMitigations, policyId];
      return {
        ...prev,
        activeMitigations: updatedMitigations
      };
    });
  };

  const [comparisonData, setComparisonData] = useState({ labels: [], datasets: [] });

  useEffect(() => {
    let isMounted = true;
    const hours = ["08:00", "12:00", "16:00", "18:00"];
    
    async function fetchData() {
      // 1. Calculate BEFORE (without policy mitigations)
      const beforeCounts = [];
      for (const h of hours) {
        const p = await predictCrowdDensity({
          monumentId: selectedMonId,
          dateStr: selectedDate,
          hourStr: h,
          simulationModifiers: {
            forceSurge: simulationModifiers.forceSurge,
            forceRain: simulationModifiers.forceRain,
            forceHeatWave: simulationModifiers.forceHeatWave,
            activeMitigations: [] // No mitigations
          }
        });
        beforeCounts.push(p.visitorCount);
      }

      // 2. Calculate AFTER (with active policy mitigations)
      const afterCounts = [];
      for (const h of hours) {
        const p = await predictCrowdDensity({
          monumentId: selectedMonId,
          dateStr: selectedDate,
          hourStr: h,
          simulationModifiers
        });
        afterCounts.push(p.visitorCount);
      }

      if (isMounted) {
        setComparisonData({
          labels: hours,
          datasets: [
            {
              label: "Standard Unmitigated Crowd",
              data: beforeCounts,
              backgroundColor: "rgba(239, 68, 68, 0.4)",
              borderColor: "rgba(239, 68, 68, 0.8)",
              borderWidth: 1.5,
              borderRadius: 4
            },
            {
              label: "Mitigated Restructured Crowd",
              data: afterCounts,
              backgroundColor: "rgba(16, 185, 129, 0.5)",
              borderColor: "rgba(16, 185, 129, 0.9)",
              borderWidth: 1.5,
              borderRadius: 4
            }
          ]
        });
      }
    }
    fetchData();
    return () => { isMounted = false; };
  }, [selectedMonId, selectedDate, simulationModifiers]);

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: "#cbd5e1", font: { family: "Plus Jakarta Sans", size: 10 } }
      },
      tooltip: {
        backgroundColor: "rgba(15, 17, 26, 0.95)",
        titleFont: { family: "Outfit" }
      }
    },
    scales: {
      x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
      y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.03)" } }
    }
  };

  const resetAll = () => {
    setSimulationModifiers({
      forceSurge: false,
      forceRain: false,
      forceHeatWave: false,
      activeMitigations: []
    });
    addLog("System reset. Clear monitoring state restored.", "success");
  };

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Title */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "1.8rem" }}>Crowd Management Simulator</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Simulate environmental events and evaluate automated crowd redistribution policies</p>
        </div>
        <button onClick={resetAll} className="btn-secondary" style={{ fontSize: "0.8rem", padding: "0.5rem 1rem" }}>
          <RefreshCw size={14} /> Reset Simulation
        </button>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "1.5rem"
      }}>
        {/* Left Side: Controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Simulator Environmental Events */}
          <div className="glass-panel" style={{ padding: "1.5rem" }}>
            <h3 style={{ fontSize: "1.1rem", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Activity size={18} style={{ color: "var(--accent)" }} /> Environmental Scenarios
            </h3>
            <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "1.25rem" }}>
              Toggle triggers to load historical extreme weather files or festival holiday spikes across the database.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div 
                onClick={() => toggleModifier("forceSurge")}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.9rem 1.2rem",
                  borderRadius: "var(--border-radius-sm)",
                  background: simulationModifiers.forceSurge ? "rgba(245, 158, 11, 0.1)" : "rgba(255,255,255,0.02)",
                  border: `1px solid ${simulationModifiers.forceSurge ? "var(--accent)" : "var(--border-color)"}`,
                  cursor: "pointer",
                  transition: "all var(--transition-fast)"
                }}
              >
                <div>
                  <strong style={{ fontSize: "0.9rem", color: simulationModifiers.forceSurge ? "var(--accent)" : "#fff" }}>Simulate Peak Festival Surge</strong>
                  <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>Boosts crowd density multipliers to represent major cultural holidays (1.9x surge)</p>
                </div>
                <div style={{
                  width: "20px",
                  height: "20px",
                  borderRadius: "4px",
                  border: "1px solid var(--border-color)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: simulationModifiers.forceSurge ? "var(--accent)" : "transparent"
                }}>
                  {simulationModifiers.forceSurge && <Check size={14} color="#000" style={{ fontWeight: "bold" }} />}
                </div>
              </div>

              <div 
                onClick={() => toggleModifier("forceRain")}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.9rem 1.2rem",
                  borderRadius: "var(--border-radius-sm)",
                  background: simulationModifiers.forceRain ? "rgba(6, 182, 212, 0.1)" : "rgba(255,255,255,0.02)",
                  border: `1px solid ${simulationModifiers.forceRain ? "var(--secondary)" : "var(--border-color)"}`,
                  cursor: "pointer",
                  transition: "all var(--transition-fast)"
                }}
              >
                <div>
                  <strong style={{ fontSize: "0.9rem", color: simulationModifiers.forceRain ? "var(--secondary)" : "#fff" }}>Simulate Heavy Monsoon Downpour</strong>
                  <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>Simulates extreme rain indices, reducing outdoor crowds (-65%) and increasing museum crowding (+15%)</p>
                </div>
                <div style={{
                  width: "20px",
                  height: "20px",
                  borderRadius: "4px",
                  border: "1px solid var(--border-color)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: simulationModifiers.forceRain ? "var(--secondary)" : "transparent"
                }}>
                  {simulationModifiers.forceRain && <Check size={14} color="#000" style={{ fontWeight: "bold" }} />}
                </div>
              </div>

              <div 
                onClick={() => toggleModifier("forceHeatWave")}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.9rem 1.2rem",
                  borderRadius: "var(--border-radius-sm)",
                  background: simulationModifiers.forceHeatWave ? "rgba(139, 92, 246, 0.08)" : "rgba(255,255,255,0.02)",
                  border: `1px solid ${simulationModifiers.forceHeatWave ? "var(--primary)" : "var(--border-color)"}`,
                  cursor: "pointer",
                  transition: "all var(--transition-fast)"
                }}
              >
                <div>
                  <strong style={{ fontSize: "0.9rem", color: simulationModifiers.forceHeatWave ? "var(--primary)" : "#fff" }}>Simulate Summer Heat Wave</strong>
                  <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>Simulates extreme temperatures (&gt;43°C), dropping noon density, shifting loads to early morning</p>
                </div>
                <div style={{
                  width: "20px",
                  height: "20px",
                  borderRadius: "4px",
                  border: "1px solid var(--border-color)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: simulationModifiers.forceHeatWave ? "var(--primary)" : "transparent"
                }}>
                  {simulationModifiers.forceHeatWave && <Check size={14} color="#fff" style={{ fontWeight: "bold" }} />}
                </div>
              </div>
            </div>
          </div>

          {/* Admin Policy Mitigations */}
          <div className="glass-panel" style={{ padding: "1.5rem" }}>
            <h3 style={{ fontSize: "1.1rem", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Settings size={18} style={{ color: "var(--primary)" }} /> Policy Mitigation Measures
            </h3>
            <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "1.25rem" }}>
              Deploy real-time administrative policies to restructure visitor patterns and resolve local bottleneck events.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {[
                {
                  id: "slot_booking",
                  title: "Deploy Hourly Entry Slot Caps",
                  desc: "Restricts visitor check-ins to 75% of maximum carrying capacity. Enforces digital queue gates."
                },
                {
                  id: "off_peak_discount",
                  title: "Dynamic Off-Peak Incentives",
                  desc: "Applies 25% entrance fee discounts for bookings before 8 AM and after 5 PM, spreading peak noon loads."
                },
                {
                  id: "dynamic_rerouting",
                  title: "Regional Rerouting Diversions",
                  desc: "Triggers navigation alerts to re-channel 22% of inbound traffic from overcapacity sites to secondary attractions."
                }
              ].map((policy) => {
                const isActive = simulationModifiers.activeMitigations.includes(policy.id);
                return (
                  <div 
                    key={policy.id}
                    onClick={() => toggleMitigation(policy.id)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.9rem 1.2rem",
                      borderRadius: "var(--border-radius-sm)",
                      background: isActive ? "rgba(16, 185, 129, 0.08)" : "rgba(255,255,255,0.02)",
                      border: `1px solid ${isActive ? "var(--success)" : "var(--border-color)"}`,
                      cursor: "pointer",
                      transition: "all var(--transition-fast)"
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: "0.9rem", color: isActive ? "var(--success)" : "#fff" }}>{policy.title}</strong>
                      <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>{policy.desc}</p>
                    </div>
                    <div style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "4px",
                      border: "1px solid var(--border-color)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: isActive ? "var(--success)" : "transparent"
                    }}>
                      {isActive && <Check size={14} color="#000" style={{ fontWeight: "bold" }} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Charts & Logger Terminal */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Visual Mitigation Effectiveness */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ fontSize: "1.1rem" }}>Mitigation Impact Analysis</h3>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Comparing hourly load curves under current conditions</span>
              </div>
              <select 
                value={selectedMonId} 
                onChange={(e) => setSelectedMonId(e.target.value)}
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
                {monuments.map(m => (
                  <option key={m.id} value={m.id} style={{ background: "var(--bg-tertiary)" }}>{m.name}</option>
                ))}
              </select>
            </div>

            {/* Compare Bar Chart */}
            <div style={{ height: "200px", position: "relative" }}>
              <Bar data={comparisonData} options={barOptions} />
            </div>

            <div style={{
              display: "flex",
              justifyContent: "space-between",
              background: "rgba(255, 255, 255, 0.02)",
              padding: "0.75rem 1.25rem",
              borderRadius: "var(--border-radius-sm)",
              fontSize: "0.75rem"
            }}>
              <span style={{ color: "var(--text-muted)" }}>
                Site: <strong>{selectedMonObj.name}</strong>
              </span>
              <span style={{ color: "var(--text-muted)" }}>
                Max Capacity Check: <strong>{selectedMonObj.capacity.toLocaleString()} visitors</strong>
              </span>
            </div>
          </div>

          {/* Admin Event Log Console */}
          <div className="glass-panel" style={{ 
            padding: "1.5rem", 
            display: "flex", 
            flexDirection: "column", 
            gap: "0.75rem",
            flexGrow: 1
          }}>
            <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Terminal size={18} style={{ color: "var(--secondary)" }} /> Administrative Live Console
            </h3>

            <div style={{
              background: "#050608",
              border: "1px solid var(--border-color)",
              borderRadius: "var(--border-radius-sm)",
              padding: "1rem",
              fontFamily: "monospace",
              fontSize: "0.75rem",
              color: "var(--text-secondary)",
              height: "220px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "0.4rem"
            }}>
              {logMessages.map((log, idx) => {
                let color = "var(--text-muted)";
                if (log.type === "warning") color = "var(--warning)";
                else if (log.type === "success") color = "var(--success)";
                else if (log.type === "policy") color = "var(--primary)";
                else if (log.type === "info") color = "var(--secondary)";

                return (
                  <div key={idx} style={{ display: "flex", gap: "0.75rem" }}>
                    <span style={{ color: "var(--text-muted)" }}>[{log.time}]</span>
                    <span style={{ color }}>{log.text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
