import React, { useState, useMemo, useEffect } from "react";
import { generateItinerary, getDistance } from "../utils/itineraryEngine";
import { fetchCityMonumentsFromAI } from "../utils/geminiService";
import { addAiMonuments, monuments } from "../data/monuments";
import { 
  Compass, 
  Calendar, 
  Sliders, 
  ArrowRight, 
  MapPin, 
  Clock, 
  Navigation, 
  ShieldCheck, 
  Download,
  AlertTriangle,
  Info,
  BadgeAlert,
  Sparkles
} from "lucide-react";

export default function ItineraryPlanner({ selectedDate, defaultInterests }) {
  // Input states
  const [cityQuery, setCityQuery] = useState("Delhi");
  const [startDate, setStartDate] = useState(selectedDate);
  const [duration, setDuration] = useState(3);
  const [pace, setPace] = useState("Standard");
  const [budget, setBudget] = useState("Premium");
  
  const [validationError, setValidationError] = useState("");

  const getTodayDateString = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };
  const todayDateStr = getTodayDateString();

  useEffect(() => {
    setValidationError("");
  }, [startDate]);
  
  // User Interest sliders (0 to 1)
  const [interests, setInterests] = useState(defaultInterests || {
    Architecture: 0.8,
    Spiritual: 0.5,
    History: 0.8,
    "Art & Craft": 0.4
  });

  const [generatedItinerary, setGeneratedItinerary] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("");
  const [notFoundCity, setNotFoundCity] = useState("");
  const [nearbyCities, setNearbyCities] = useState(["Coimbatore", "Delhi", "Hampi", "Jaipur", "Agra", "Madurai"]);

  const getNearbyCitiesFallback = async (query) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + " india")}`, {
        headers: { "User-Agent": "Zyatra-App" }
      });
      const data = await res.json();
      if (data && data.length > 0) {
        const queryCoords = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        
        // Find closest cities from our DB
        const cityDistances = new Map();
        monuments.forEach(m => {
          if (!m.city) return;
          const dist = getDistance(queryCoords, m.coordinates);
          if (!cityDistances.has(m.city) || cityDistances.get(m.city) > dist) {
            cityDistances.set(m.city, dist);
          }
        });
        
        const sortedCities = Array.from(cityDistances.entries())
          .sort((a, b) => a[1] - b[1])
          .slice(0, 5)
          .map(entry => entry[0]);
          
        if (sortedCities.length > 0) {
          setNearbyCities(sortedCities);
        }
      }
    } catch (e) {
      console.warn("Geocoding fallback failed", e);
    }
  };

  // Generate itinerary action
  const handleGenerate = async () => {
    setValidationError("");
    setNotFoundCity("");
    if (startDate < todayDateStr) {
      setValidationError("Start date cannot be in the past.");
      return;
    }
    setIsGenerating(true);
    setLoadingStatus("Computing Optimum Path...");

    try {
      let result = await generateItinerary({
        cityQuery,
        startDateStr: startDate,
        durationDays: duration,
        interests,
        pace,
        budget
      });

      if (result && result.error) {
        // Fallback to Gemini AI if city not in local DB: fetch dataset, cache, and retry
        try {
          setLoadingStatus("AI is mapping new city (this may take a few moments)...");
          const aiMonuments = await fetchCityMonumentsFromAI(cityQuery);
          addAiMonuments(aiMonuments); // Adds to runtime + localStorage

          setLoadingStatus("Finalizing Itinerary...");
          // Retry local generation with the newly populated dataset
          result = await generateItinerary({
            cityQuery,
            startDateStr: startDate,
            durationDays: duration,
            interests,
            pace,
            budget
          });
          
          if (result && result.error) {
            await getNearbyCitiesFallback(cityQuery);
            setNotFoundCity(cityQuery);
            setIsGenerating(false);
            return;
          }
        } catch (err) {
          console.warn("AI Fallback failed:", err);
          await getNearbyCitiesFallback(cityQuery);
          setNotFoundCity(cityQuery);
          setIsGenerating(false);
          return;
        }
      }
      setGeneratedItinerary(result);
    } catch (error) {
      setValidationError("Failed to generate itinerary.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Run generation initially on mount if not already done
  useEffect(() => {
    if (!generatedItinerary && startDate) {
      (async () => {
        const result = await generateItinerary({
          cityQuery: "Delhi",
          startDateStr: startDate,
          durationDays: 3,
          interests: { Architecture: 0.8, Spiritual: 0.5, History: 0.8, "Art & Craft": 0.4 },
          pace: "Standard",
          budget: "Premium"
        });
        setGeneratedItinerary(result);
      })();
    }
  }, [startDate]);

  const handleInterestChange = (category, value) => {
    setInterests(prev => ({
      ...prev,
      [category]: parseFloat(value)
    }));
  };

  const getDensityBadgeStyle = (lvl) => {
    switch (lvl) {
      case "Critical":
        return { bg: "rgba(239, 68, 68, 0.15)", text: "var(--danger)" };
      case "High":
        return { bg: "rgba(249, 115, 22, 0.15)", text: "var(--warning)" };
      case "Moderate":
        return { bg: "rgba(245, 158, 11, 0.15)", text: "var(--accent)" };
      default:
        return { bg: "rgba(16, 185, 129, 0.15)", text: "var(--success)" };
    }
  };

  const handleDownload = () => {
    // Generate a downloadable text file representing the itinerary
    if (!generatedItinerary) return;
    
    let textContent = `ZYATRA AI HERITAGE ITINERARY\n`;
    textContent += `Circuit: ${generatedItinerary.circuitName}\n`;
    textContent += `Pace: ${generatedItinerary.metrics.travelPace} | Budget: ${generatedItinerary.metrics.transportLevel}\n`;
    textContent += `Total Monuments: ${generatedItinerary.metrics.totalMonumentsVisited} | Distance: ${generatedItinerary.metrics.totalDistanceKm} km\n`;
    textContent += `==================================================\n\n`;

    generatedItinerary.itineraryDays.forEach(day => {
      textContent += `DAY ${day.dayIndex} - ${day.dateFormatted} (${day.generalWeather.temp}°C, ${day.generalWeather.condition})\n`;
      textContent += `--------------------------------------------------\n`;
      day.schedule.forEach(item => {
        if (item.type === "visit") {
          textContent += `[VISIT] ${item.scheduledHour} - ${item.name} (${item.city})\n`;
          textContent += `        Interest: ${item.category} | Crowd: ${item.prediction.densityLevel}\n`;
          if (item.notes) textContent += `        Notes: ${item.notes}\n`;
        } else {
          textContent += `[TRAVEL] Travel to ${item.to} via ${item.transportMode} (${item.distanceKm} km, ~${item.durationMins} mins)\n`;
        }
      });
      textContent += `\n`;
    });

    const element = document.createElement("a");
    const file = new Blob([textContent], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `Zyatra_Itinerary_${generatedItinerary.circuitName.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Page Title */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "1.8rem" }}>Personalized Itinerary Planner</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Generate optimized travel plans aligning user interests and weather with real-time crowd avoidance triggers</p>
        </div>
        {generatedItinerary && (
          <button 
            onClick={handleDownload}
            className="btn-secondary"
            style={{ padding: "0.6rem 1.25rem", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.5rem" }}
          >
            <Download size={16} /> Export Itinerary
          </button>
        )}
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "330px 1fr",
        gap: "1.5rem",
        alignItems: "start"
      }}>
        {/* Left Side: Parameters Form */}
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Sliders size={18} style={{ color: "var(--primary)" }} /> Setup Parameters
          </h3>

          {/* City text input selection */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Target City or State</label>
            <input 
              type="text" 
              value={cityQuery} 
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="e.g. Agra, Madurai, Delhi..."
              style={{
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
                padding: "0.75rem 1rem",
                borderRadius: "var(--border-radius-sm)",
                outline: "none",
                fontWeight: "500",
                fontSize: "0.85rem"
              }}
            />
          </div>

          {/* Start Date & Duration */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Start Date</label>
              <input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)}
                min={todayDateStr}
                style={{
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-primary)",
                  padding: "0.6rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none",
                  fontSize: "0.85rem"
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Duration (Days)</label>
              <input 
                type="number" 
                min="1" 
                max="14" 
                value={duration} 
                onChange={(e) => setDuration(parseInt(e.target.value) || 1)}
                style={{
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-primary)",
                  padding: "0.6rem 0.8rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none",
                  fontSize: "0.85rem"
                }}
              />
            </div>
          </div>

          {/* Pace & Budget */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Travel Pace</label>
              <select 
                value={pace} 
                onChange={(e) => setPace(e.target.value)}
                style={{
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-primary)",
                  padding: "0.65rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none"
                }}
              >
                <option value="Relaxed" style={{ background: "var(--bg-tertiary)" }}>Relaxed</option>
                <option value="Standard" style={{ background: "var(--bg-tertiary)" }}>Standard</option>
                <option value="Fast" style={{ background: "var(--bg-tertiary)" }}>High Intensity</option>
              </select>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Transit Budget</label>
              <select 
                value={budget} 
                onChange={(e) => setBudget(e.target.value)}
                style={{
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-primary)",
                  padding: "0.65rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none"
                }}
              >
                <option value="Economy" style={{ background: "var(--bg-tertiary)" }}>Economy</option>
                <option value="Premium" style={{ background: "var(--bg-tertiary)" }}>Premium</option>
                <option value="Luxury" style={{ background: "var(--bg-tertiary)" }}>Luxury</option>
              </select>
            </div>
          </div>

          {/* Interest Sliders */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem", borderTop: "1px solid var(--border-color)", paddingTop: "1rem" }}>
            <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "600" }}>Cultural Preference Profiler</span>
            {Object.entries(interests).map(([category, val]) => (
              <div key={category} style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem" }}>
                  <span style={{ color: "var(--text-secondary)" }}>{category}</span>
                  <span style={{ color: "var(--primary)", fontWeight: "bold" }}>{Math.round(val * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="1" 
                  step="0.1" 
                  value={val} 
                  onChange={(e) => handleInterestChange(category, e.target.value)}
                  style={{
                    accentColor: "var(--primary)",
                    cursor: "pointer",
                    height: "4px",
                    background: "var(--border-color)",
                    borderRadius: "2px"
                  }}
                />
              </div>
            ))}
          </div>

          {validationError && (
            <div style={{
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px solid var(--danger)",
              color: "var(--danger)",
              padding: "0.6rem 0.8rem",
              borderRadius: "var(--border-radius-sm)",
              fontSize: "0.75rem",
              fontWeight: "600",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              marginTop: "0.5rem"
            }}>
              <AlertTriangle size={14} /> {validationError}
            </div>
          )}

          <button 
            onClick={handleGenerate}
            disabled={isGenerating}
            className="btn-primary"
            style={{ width: "100%", justifyContent: "center", marginTop: "0.5rem" }}
          >
            {isGenerating ? loadingStatus : "Generate AI Itinerary"} 
            <Sparkles size={16} />
          </button>
        </div>

        {/* Right Side: Timeline Results */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {notFoundCity ? (
            <div className="glass-panel" style={{
              padding: "4rem 2rem",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "1.25rem"
            }}>
              <MapPin size={48} style={{ color: "var(--danger)" }} />
              <h4 style={{ fontSize: "1.2rem", color: "var(--danger)" }}>No heritage monuments found in "{notFoundCity}"</h4>
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", maxWidth: "450px", lineHeight: "1.6" }}>
                Our database doesn't have major heritage sites mapped for this location, and our live AI fallback is currently unavailable due to API quota limits.
                <br/><br/>
                Please try exploring one of these <strong>nearby heritage destinations</strong> instead:
              </p>
              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", marginTop: "1rem", flexWrap: "wrap", maxWidth: "400px" }}>
                {nearbyCities.map(c => (
                  <button 
                    key={c} 
                    onClick={() => { setCityQuery(c); setNotFoundCity(""); }} 
                    style={{
                      background: "rgba(139, 92, 246, 0.1)",
                      border: "1px solid rgba(139, 92, 246, 0.3)",
                      color: "var(--primary)",
                      padding: "0.5rem 1.25rem",
                      borderRadius: "var(--border-radius-full)",
                      fontSize: "0.8rem",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "var(--transition-fast)"
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.background = "rgba(139, 92, 246, 0.2)"; e.currentTarget.style.borderColor = "var(--primary)"; }}
                    onMouseOut={(e) => { e.currentTarget.style.background = "rgba(139, 92, 246, 0.1)"; e.currentTarget.style.borderColor = "rgba(139, 92, 246, 0.3)"; }}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ) : generatedItinerary ? (
            <>

              {/* Day-by-Day Timeline */}
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                {generatedItinerary.itineraryDays.map((day) => (
                  <div key={day.dayIndex} className="glass-panel" style={{ padding: "1.5rem" }}>
                    {/* Day Heading */}
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: "1px solid var(--border-color)",
                      paddingBottom: "0.75rem",
                      marginBottom: "1.25rem"
                    }}>
                      <h4 style={{ fontSize: "1.1rem", fontWeight: "700" }}>
                        Day {day.dayIndex} — <span style={{ color: "var(--text-secondary)" }}>{day.dateFormatted}</span>
                      </h4>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                        <span style={{ background: "rgba(255,255,255,0.03)", padding: "0.2rem 0.5rem", borderRadius: "4px" }}>
                          🌤️ {day.generalWeather.temp}°C ({day.generalWeather.condition})
                        </span>
                      </div>
                    </div>
                    {/* Schedule Steps */}
                    <div style={{ display: "flex", flexDirection: "column", position: "relative", paddingLeft: "1.5rem" }}>
                      {/* Timeline center line */}
                      <div style={{
                        position: "absolute",
                        left: "4px",
                        top: "10px",
                        bottom: "10px",
                        width: "2px",
                        background: "linear-gradient(to bottom, var(--border-color), var(--primary-glow), var(--border-color))"
                      }} />

                      {day.schedule.map((item, idx) => {
                        if (item.type === "visit" || item.type === "visit_local") {
                          const isLocal = item.type === "visit_local";
                          const badBadge = isLocal 
                            ? { bg: "rgba(6, 182, 212, 0.15)", text: "var(--secondary)" }
                            : getDensityBadgeStyle(item.prediction.densityLevel);
                          
                          return (
                            <div key={idx} style={{ position: "relative", marginBottom: "1rem" }} className="animate-fade-in">
                              {/* Glowing node point */}
                              <div style={{
                                position: "absolute",
                                left: "-22px",
                                top: "4px",
                                width: "10px",
                                height: "10px",
                                borderRadius: "50%",
                                background: isLocal ? "var(--secondary)" : item.prediction.statusColor,
                                boxShadow: `0 0 10px ${isLocal ? "var(--secondary)" : item.prediction.statusColor}`
                              }} />

                              <div style={{
                                background: "rgba(255,255,255,0.02)",
                                border: "1px solid var(--border-color)",
                                borderRadius: "var(--border-radius-sm)",
                                padding: "1rem",
                                display: "grid",
                                gridTemplateColumns: "100px 1fr 120px",
                                gap: "1rem",
                                alignItems: "center"
                              }}>
                                {/* Hour */}
                                <div style={{ display: "flex", flexDirection: "column" }}>
                                  <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600" }}>VISIT TIME</span>
                                  <span style={{ fontSize: "1.1rem", fontWeight: "700", color: "#fff", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                                    <Clock size={14} style={{ color: "var(--primary)" }} /> {item.scheduledHour}
                                  </span>
                                </div>

                                {/* Monument / Spot info */}
                                <div>
                                  <h5 style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text-primary)" }}>{item.name}</h5>
                                  <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.2rem" }}>
                                    <MapPin size={10} /> {item.city}, {item.category} {item.distance && `(${item.distance} away)`}
                                  </p>
                                  {isLocal && (
                                    <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.25rem", lineHeight: "1.3" }}>
                                      {item.desc}
                                    </p>
                                  )}

                                  {/* Reroute / Rescheduled alert warnings */}
                                  {item.notes && (
                                    <p style={{
                                      fontSize: "0.7rem",
                                      color: item.wasRescheduled ? "var(--secondary)" : "var(--accent)",
                                      background: item.wasRescheduled ? "rgba(6, 182, 212, 0.08)" : "rgba(245, 158, 11, 0.05)",
                                      padding: "0.25rem 0.5rem",
                                      borderRadius: "4px",
                                      marginTop: "0.4rem",
                                      display: "inline-block",
                                      border: `1px solid ${item.wasRescheduled ? "rgba(6,182,212,0.15)" : "rgba(245,158,11,0.15)"}`
                                    }}>
                                      {item.notes}
                                    </p>
                                  )}
                                </div>

                                {/* Crowd prediction gauge */}
                                <div style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.25rem" }}>
                                  <span style={{ fontSize: "0.65rem", color: "var(--text-muted)", fontWeight: "600" }}>{isLocal ? "LOCATION TYPE" : "CROWD VOLUME"}</span>
                                  <span style={{
                                    fontSize: "0.7rem",
                                    fontWeight: "bold",
                                    padding: "0.15rem 0.6rem",
                                    borderRadius: "10px",
                                    backgroundColor: badBadge.bg,
                                    color: badBadge.text,
                                    textTransform: "uppercase"
                                  }}>{isLocal ? "Local Spot" : item.prediction.densityLevel}</span>
                                </div>
                              </div>
                            </div>
                          );
                        } else if (item.type === "intercity_transfer") {
                          return (
                            <div key={idx} style={{
                              position: "relative",
                              margin: "0.5rem 0 1.5rem 0.5rem",
                              background: "rgba(139, 92, 246, 0.04)",
                              border: "1px dashed rgba(139, 92, 246, 0.25)",
                              padding: "0.75rem 1rem",
                              borderRadius: "var(--border-radius-sm)",
                              display: "flex",
                              alignItems: "center",
                              gap: "0.75rem",
                              animation: "fadeIn var(--transition-normal) forwards"
                            }}>
                              <Navigation size={14} style={{ color: "var(--primary)", transform: "rotate(90deg)" }} />
                              <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                                🚗 <strong>Inter-City Transfer</strong>: Travel from <strong>{item.from}</strong> to <strong>{item.to}</strong> — <span style={{ color: "var(--secondary)", fontWeight: "bold", background: "rgba(6, 182, 212, 0.1)", padding: "0.15rem 0.45rem", borderRadius: "4px", border: "1px solid rgba(6, 182, 212, 0.2)", margin: "0 0.2rem" }}>{item.durationMins} mins</span> ({Math.round(item.distanceKm)} km) via {item.transportMode} — Est: <span style={{ color: "var(--accent)", fontWeight: "bold", background: "rgba(245, 158, 11, 0.1)", padding: "0.15rem 0.45rem", borderRadius: "4px", border: "1px solid rgba(245, 158, 11, 0.2)", margin: "0 0.2rem" }}>₹{item.costEstimateRs}</span>
                              </span>
                            </div>
                          );
                        } else {
                          // Travel step (local short distance)
                          return (
                            <div key={idx} style={{
                              position: "relative",
                              margin: "0.25rem 0 1.25rem 0.5rem",
                              display: "flex",
                              alignItems: "center",
                              gap: "0.75rem"
                            }}>
                              <Navigation size={14} style={{ color: "var(--secondary)", transform: "rotate(45deg)" }} />
                              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                 Travel: <span style={{ color: "var(--secondary)", fontWeight: "bold", background: "rgba(6, 182, 212, 0.08)", padding: "0.15rem 0.4rem", borderRadius: "4px", border: "1px solid rgba(6, 182, 212, 0.15)", margin: "0 0.2rem" }}>{item.durationMins} mins</span> ({item.distanceKm} km) via {item.transportMode} — Est. cost: <span style={{ color: "var(--accent)", fontWeight: "bold", background: "rgba(245, 158, 11, 0.08)", padding: "0.15rem 0.4rem", borderRadius: "4px", border: "1px solid rgba(245, 158, 11, 0.15)", margin: "0 0.2rem" }}>₹{item.costEstimateRs}</span>
                              </span>
                            </div>
                          );
                        }
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="glass-panel" style={{
              padding: "4rem 2rem",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "1rem"
            }}>
              <Compass size={48} className="animate-float" style={{ color: "var(--primary-glow)" }} />
              <h4 style={{ fontSize: "1.2rem" }}>No Itinerary Generated Yet</h4>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", maxWidth: "400px" }}>
                Select your preferences in the left panel and click "Generate AI Itinerary" to compute a customized crowd-optimized travel plan.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
