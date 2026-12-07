import React, { useState, useMemo, useEffect } from "react";
import { fetchLiveWeather } from "../utils/weatherService";
import { monuments } from "../data/monuments";
import { predictCrowdDensity } from "../utils/crowdEngine";
import { 
  Search, 
  MapPin, 
  Calendar, 
  Clock, 
  CloudRain, 
  Sun, 
  AlertTriangle, 
  CheckCircle,
  HelpCircle,
  ArrowRight,
  Compass,
  Map,
  Volume2,
  VolumeX
} from "lucide-react";

// Robust human-friendly time parser
function parseTimeInput(str) {
  const clean = str.trim().toLowerCase();
  
  // 1. Matches hh:mm am/pm or hh am/pm
  const match = clean.match(/^(\d+)(?::(\d+))?\s*(am|pm)?$/);
  if (match) {
    let hrs = parseInt(match[1]);
    let mins = parseInt(match[2] || "0");
    const ampm = match[3];
    
    if (ampm === "pm" && hrs < 12) hrs += 12;
    if (ampm === "am" && hrs === 12) hrs = 0;
    
    const hrsStr = hrs.toString().padStart(2, '0');
    const minsStr = mins.toString().padStart(2, '0');
    return `${hrsStr}:${minsStr}`;
  }
  
  // 2. Matches standard colon format (e.g. 14:30)
  const colonMatch = clean.match(/^(\d+):(\d+)$/);
  if (colonMatch) {
    return `${colonMatch[1].padStart(2, '0')}:${colonMatch[2].padStart(2, '0')}`;
  }
  
  return "12:00"; // fallback
}

// Haversine distance calculator
function getDistance(coords1, coords2) {
  if (!coords1 || !coords2) return 9999;
  const R = 6371; // Earth's radius in km
  const dLat = ((coords2.lat - coords1.lat) * Math.PI) / 180;
  const dLng = ((coords2.lng - coords1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((coords1.lat * Math.PI) / 180) *
      Math.cos((coords2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
}

export default function QuickSearch({ selectedDate }) {
  const [searchQuery, setSearchQuery] = useState("Taj Mahal");
  const [monumentId, setMonumentId] = useState("taj_mahal");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [travelDate, setTravelDate] = useState(selectedDate);
  const [travelTimeInput, setTravelTimeInput] = useState("12:00 PM");
  
  const [searchResult, setSearchResult] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [searchResult]);

  const toggleAudioGuide = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      window.speechSynthesis.cancel();
      
      const textToSpeak = `${searchResult.monument.name}, located in ${searchResult.monument.city}, ${searchResult.monument.state}. ${searchResult.monument.historicalSignificance}`;
      
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.rate = 0.95;
      
      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find(v => v.lang.startsWith("en-IN")) || voices.find(v => v.lang.startsWith("en-"));
      if (voice) {
        utterance.voice = voice;
      }
      
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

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
  }, [travelDate, travelTimeInput]);

  // Filter monuments based on user search text input
  const filteredMonuments = useMemo(() => {
    if (!searchQuery) return monuments;
    const q = searchQuery.toLowerCase();
    return monuments.filter(
      m => m.name.toLowerCase().includes(q) || 
           m.city.toLowerCase().includes(q) || 
           m.state.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const selectedMonument = useMemo(() => {
    return monuments.find(m => m.id === monumentId) || monuments[0];
  }, [monumentId]);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    setValidationError("");

    // Validate past date
    if (travelDate < todayDateStr) {
      setValidationError("Travel date cannot be in the past.");
      return;
    }

    // Validate past time for today
    const parsedTime = parseTimeInput(travelTimeInput);
    if (travelDate === todayDateStr) {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMin = now.getMinutes();
      const [selHour, selMin] = parsedTime.split(":").map(Number);
      
      if (selHour < currentHour || (selHour === currentHour && selMin < currentMin)) {
        setValidationError("Expected visiting hour cannot be in the past for today's date.");
        return;
      }
    }

    setIsSearching(true);

    // If input doesn't map exactly to selected ID, find closest text match
    let activeMonId = monumentId;
    const exactMatch = monuments.find(m => m.name.toLowerCase() === searchQuery.toLowerCase());
    if (exactMatch) {
      activeMonId = exactMatch.id;
    } else if (filteredMonuments.length > 0) {
      activeMonId = filteredMonuments[0].id;
    } else {
      setValidationError(`No heritage monument found matching "${searchQuery}". Please select a valid site from the suggestions.`);
      setIsSearching(false);
      return;
    }

    const activeMon = monuments.find(m => m.id === activeMonId) || monuments[0];

    // Fetch live weather from OpenWeatherMap using monument coordinates
    const liveWeather = activeMon.coordinates
      ? await fetchLiveWeather(activeMon.coordinates.lat, activeMon.coordinates.lng)
      : null;

    await new Promise(r => setTimeout(r, 600));

    // 1. Predict for target monument (inject live weather if available)
    const targetPredict = await predictCrowdDensity({
      monumentId: activeMonId,
      dateStr: travelDate,
      hourStr: parsedTime,
      liveWeather
    });

    // 2. Identify if there's a problem
    const dateObj = new Date(travelDate);
    const dayName = dateObj.toLocaleDateString("en-US", { weekday: "long" });
    
    const isWeeklyClosed = activeMon.closedOn.includes(dayName);
    
    const parsedTimeNum = parseFloat(parsedTime.replace(":", "."));
    const openTimeNum = parseFloat(activeMon.openingHours.open.replace(":", "."));
    const closeTimeNum = parseFloat(activeMon.openingHours.close.replace(":", "."));
    const isHourClosed = (parsedTimeNum < openTimeNum) || (parsedTimeNum > closeTimeNum);
    
    const isClosed = isWeeklyClosed || isHourClosed;
    const isOvercrowded = targetPredict.utilization > 0.85;
    const isBadWeather = targetPredict.weather.rain > 100 || targetPredict.weather.temp > 40;

    let isProblematic = isClosed || isOvercrowded || isBadWeather;
    let primaryProblem = "";
    if (isWeeklyClosed) primaryProblem = "weekly_closed";
    else if (isHourClosed) primaryProblem = "hour_closed";
    else if (isOvercrowded) primaryProblem = "overcrowded";
    else if (isBadWeather) primaryProblem = "bad_weather";

    // 3. Find alternatives
    let alternativeSuggestions = [];
    let alternativeSite = null;

    if (isProblematic) {
      // Find alternative site in the same state/city
      const alternativesInState = monuments.filter(
        m => m.id !== activeMonId
      );

      const scoredAlts = await Promise.all(alternativesInState.map(async alt => {
        const altPred = await predictCrowdDensity({
          monumentId: alt.id,
          dateStr: travelDate,
          hourStr: parsedTime
        });
        const distance = getDistance(activeMon.coordinates, alt.coordinates);
        return { alt, pred: altPred, distance };
      }));

        // Filter: Must be open, and within 60km
        let openAlts = scoredAlts.filter(item => item.pred.densityLevel !== "Closed" && item.distance < 60);
        
        if (openAlts.length === 0) {
          // Fallback to same state open alternatives
          openAlts = scoredAlts.filter(item => item.pred.densityLevel !== "Closed" && item.alt.state === activeMon.state);
        }

        // Sort by closest distance first
        openAlts.sort((a, b) => a.distance - b.distance);

        if (openAlts.length > 0) {
          alternativeSite = {
            alt: openAlts[0].alt,
            pred: openAlts[0].pred,
            distance: openAlts[0].distance
          };
        }

        // Suggestions for alternative times on the same day
        const dayHours = ["08:00", "16:00", "18:00"];
        for (const h of dayHours) {
          if (h !== parsedTime) {
            const hPred = await predictCrowdDensity({
              monumentId: activeMonId,
              dateStr: travelDate,
              hourStr: h
            });
            if (hPred.densityLevel !== "Closed" && hPred.utilization < 0.65) {
              const displayHour = parseInt(h.split(":")[0]);
              const ampm = displayHour >= 12 ? "PM" : "AM";
              const formattedH = `${displayHour > 12 ? displayHour - 12 : displayHour === 0 ? 12 : displayHour}:00 ${ampm}`;
              
              alternativeSuggestions.push({
                type: "time",
                hour: h,
                density: hPred.densityLevel,
                utilization: hPred.utilization,
                text: `Shift visit to ${formattedH} (predicted ${hPred.densityLevel} density, saving wait time)`
              });
            }
          }
        }
      }

      setSearchResult({
        monument: activeMon,
        date: travelDate,
        time: travelTimeInput,
        parsedTime,
        prediction: targetPredict,
        dayName,
        isClosed,
        isOvercrowded,
        isBadWeather,
        isProblematic,
        primaryProblem,
        alternativeSite,
        alternativeSuggestions
      });

      setIsSearching(false);
  };

  // Perform search initially
  useEffect(() => {
    if (!searchResult && travelDate) {
      handleSearch();
    }
  }, [travelDate]);

  // Weather icons helper
  const getWeatherIcon = (cond) => {
    if (cond.includes("Monsoon") || cond.includes("Showers") || cond.includes("Drizzle")) {
      return <CloudRain size={24} style={{ color: "var(--secondary)" }} />;
    }
    return <Sun size={24} style={{ color: "var(--accent)" }} />;
  };

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Title */}
      <div>
        <h2 style={{ fontSize: "1.8rem" }}>Quick Destination Checker</h2>
        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Instant check on crowding capacities, operational status, and dynamic weather warnings</p>
      </div>

      {/* Main Grid */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "330px 1fr",
        gap: "1.5rem",
        alignItems: "start"
      }}>
        
        {/* Search Panel Card */}
        <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Search size={18} style={{ color: "var(--secondary)" }} /> Target Query
          </h3>

          <form onSubmit={handleSearch} style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
            
            {/* Search Input Box with Autocomplete Dropdown */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", position: "relative" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Destination Site</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  // Delay closing suggestions to allow onClick to register
                  setTimeout(() => setShowSuggestions(false), 200);
                }}
                placeholder="Type monument, city, or state..."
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

              {/* Autocomplete suggestions dropdown */}
              {showSuggestions && filteredMonuments.length > 0 && (
                <div style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  width: "100%",
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "var(--border-radius-sm)",
                  zIndex: 10,
                  maxHeight: "190px",
                  overflowY: "auto",
                  boxShadow: "0 10px 25px rgba(0,0,0,0.4)",
                  marginTop: "4px"
                }}>
                  {filteredMonuments.map(m => (
                    <div
                      key={m.id}
                      onMouseDown={() => {
                        setSearchQuery(m.name);
                        setMonumentId(m.id);
                        setShowSuggestions(false);
                      }}
                      style={{
                        padding: "0.6rem 0.9rem",
                        cursor: "pointer",
                        borderBottom: "1px solid rgba(255,255,255,0.02)"
                      }}
                      className="suggestion-item"
                    >
                      <div style={{ fontSize: "0.8rem", fontWeight: "600", color: "#fff" }}>{m.name}</div>
                      <div style={{ fontSize: "0.65rem", color: "var(--text-muted)" }}>{m.city}, {m.state}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Travel Date */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Date of Travel</label>
              <input 
                type="date" 
                value={travelDate} 
                onChange={(e) => setTravelDate(e.target.value)}
                min={todayDateStr}
                max="2030-12-31"
                required
                style={{
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "#fff",
                  padding: "0.7rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none",
                  fontSize: "0.85rem"
                }}
              />
            </div>

            {/* Expected Hour Input Box */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Expected Visiting Hour</label>
              <input
                type="text"
                value={travelTimeInput}
                onChange={(e) => setTravelTimeInput(e.target.value)}
                placeholder="e.g., 8:00 AM, 12:00 PM, 18:30"
                required
                style={{
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "#fff",
                  padding: "0.7rem 1rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none",
                  fontSize: "0.85rem"
                }}
              />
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
                marginBottom: "0.5rem"
              }}>
                <AlertTriangle size={14} /> {validationError}
              </div>
            )}

            <button 
              type="submit" 
              disabled={isSearching}
              className="btn-primary"
              style={{ width: "100%", justifyContent: "center", marginTop: "0.5rem" }}
            >
              {isSearching ? "Searching Datasets..." : "Check Heritage Status"}
            </button>

          </form>
        </div>

        {/* Results Panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {searchResult ? (
            <div className="glass-panel animate-fade-in" style={{ padding: "2rem" }}>
              
              {/* Result Header */}
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                borderBottom: "1px solid var(--border-color)",
                paddingBottom: "1.25rem",
                marginBottom: "1.5rem"
              }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <MapPin size={16} style={{ color: "var(--primary)" }} />
                    <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: "600" }}>
                      {searchResult.monument.city}, {searchResult.monument.state}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.4rem", flexWrap: "wrap" }}>
                    <h3 style={{ fontSize: "1.5rem", margin: 0 }}>{searchResult.monument.name}</h3>
                    <button 
                      onClick={toggleAudioGuide}
                      title={isSpeaking ? "Mute Audio Guide" : "Listen to Audio Guide"}
                      style={{
                        background: isSpeaking ? "rgba(6, 182, 212, 0.12)" : "rgba(255, 255, 255, 0.05)",
                        border: isSpeaking ? "1px solid var(--secondary)" : "1px solid var(--border-color)",
                        color: isSpeaking ? "var(--secondary)" : "var(--text-secondary)",
                        padding: "0.25rem 0.65rem",
                        borderRadius: "20px",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem",
                        fontSize: "0.7rem",
                        fontWeight: "600",
                        outline: "none",
                        transition: "all 0.2s"
                      }}
                    >
                      {isSpeaking ? <VolumeX size={12} /> : <Volume2 size={12} />}
                      {isSpeaking ? "Mute Guide" : "Audio Guide"}
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.3rem" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "500" }}>
                    {searchResult.dayName}, {new Date(searchResult.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                  <span style={{ fontSize: "0.85rem", color: "#fff", fontWeight: "700" }}>
                    🕒 Scheduled: {searchResult.time} ({searchResult.parsedTime})
                  </span>
                </div>
              </div>

              {/* Status Analysis Grid */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "1.25rem",
                marginBottom: "1.5rem"
              }}>
                
                {/* 1. Schedule Status */}
                <div style={{
                  background: "rgba(255, 255, 255, 0.02)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "var(--border-radius-sm)",
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.4rem"
                }}>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600" }}>1. SCHEDULE & HOURS</span>
                  <strong style={{ 
                    fontSize: "1.1rem", 
                    color: searchResult.isClosed ? "var(--danger)" : "var(--success)" 
                  }}>
                    {searchResult.isClosed ? "CLOSED" : "OPERATIONAL"}
                  </strong>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                    {searchResult.isClosed 
                      ? searchResult.primaryProblem === "weekly_closed"
                        ? `Closed weekly on ${searchResult.dayName}s` 
                        : `Closed at ${searchResult.time} (Open: ${searchResult.monument.openingHours.open} - ${searchResult.monument.openingHours.close})`
                      : `Open: ${searchResult.monument.openingHours.open} - ${searchResult.monument.openingHours.close}`}
                  </span>
                </div>

                {/* 2. Crowd Density */}
                <div style={{
                  background: "rgba(255, 255, 255, 0.02)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "var(--border-radius-sm)",
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.4rem"
                }}>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600" }}>2. predicted CROWDING</span>
                  <strong style={{ 
                    fontSize: "1.1rem", 
                    color: searchResult.prediction.statusColor 
                  }}>
                    {searchResult.isClosed ? "N/A" : searchResult.prediction.densityLevel}
                  </strong>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                    {searchResult.isClosed ? "Site is shut" : `Est. visitors: ${searchResult.prediction.visitorCount}/hr`}
                  </span>
                </div>

                {/* 3. Weather Forecast */}
                <div style={{
                  background: "rgba(255, 255, 255, 0.02)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "var(--border-radius-sm)",
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.4rem"
                }}>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: "600", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    3. METEOROLOGY
                    {searchResult.prediction.weather.live && (
                      <span style={{
                        background: "rgba(34, 197, 94, 0.15)",
                        border: "1px solid var(--success)",
                        color: "var(--success)",
                        fontSize: "0.55rem",
                        fontWeight: "700",
                        padding: "0.1rem 0.35rem",
                        borderRadius: "4px",
                        letterSpacing: "0.05em"
                      }}>● LIVE</span>
                    )}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    {getWeatherIcon(searchResult.prediction.weather.condition)}
                    <strong style={{ fontSize: "1.1rem" }}>{searchResult.prediction.weather.temp}°C</strong>
                  </div>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                    {searchResult.prediction.weather.condition} ({searchResult.prediction.weather.description})
                  </span>
                </div>

              </div>

              {/* Status Report / Banner */}
              {!searchResult.isProblematic ? (
                <div style={{
                  background: "rgba(16, 185, 129, 0.1)",
                  border: "1px solid var(--success)",
                  borderRadius: "var(--border-radius-sm)",
                  padding: "1rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  marginBottom: "1.5rem"
                }}>
                  <CheckCircle size={20} style={{ color: "var(--success)" }} />
                  <span style={{ fontSize: "0.8rem" }}>
                    <strong>Conditions check passed:</strong> The destination is open, crowd density is safe, and weather is pleasant. Enjoy your visit!
                  </span>
                </div>
              ) : (
                <div style={{
                  background: "rgba(239, 68, 68, 0.12)",
                  border: "1px solid var(--danger)",
                  borderRadius: "var(--border-radius-sm)",
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                  marginBottom: "1.5rem"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <AlertTriangle size={20} style={{ color: "var(--danger)" }} />
                    <span style={{ fontSize: "0.8rem", fontWeight: "600", color: "#fff" }}>
                      Problematic Conditions Detected
                    </span>
                  </div>
                  <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginLeft: "2.1rem" }}>
                    {searchResult.primaryProblem === "weekly_closed" && `This heritage monument is closed weekly on ${searchResult.dayName}s. General public entries are blocked.`}
                    {searchResult.primaryProblem === "hour_closed" && `The monument is closed at your selected time (${searchResult.time}). Operating hours are: ${searchResult.monument.openingHours.open} - ${searchResult.monument.openingHours.close}.`}
                    {searchResult.primaryProblem === "overcrowded" && `Critical crowd bottleneck alert! Hourly visitor loads are projected to reach ${Math.round(searchResult.prediction.utilization * 100)}% capacity, causing major ticket delays (>40 mins).`}
                    {searchResult.primaryProblem === "bad_weather" && `Weather warning active: ${searchResult.prediction.weather.condition} conditions simulated on this date (${searchResult.prediction.weather.temp}°C, ${searchResult.prediction.weather.rain}mm rain).`}
                  </p>
                </div>
              )}

              {/* Alternatives Suggestions Section */}
              {searchResult.isProblematic && (
                <div style={{
                  borderTop: "1px solid var(--border-color)",
                  paddingTop: "1.5rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "1.5rem"
                }}>
                  <h4 style={{ fontSize: "1rem", color: "var(--secondary)", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <Compass size={16} /> Zyatra Smart Mitigation Alternatives
                  </h4>

                  {/* 1. Suggest alternate hours on same day */}
                  {searchResult.alternativeSuggestions.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>SUGGESTED TIME SLOTS TODAY</span>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                        {searchResult.alternativeSuggestions.map((s, idx) => (
                          <div key={idx} style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            background: "rgba(255, 255, 255, 0.02)",
                            padding: "0.5rem 0.75rem",
                            borderRadius: "4px",
                            fontSize: "0.75rem",
                            border: "1px solid var(--border-color)"
                          }}>
                            <span style={{ color: "var(--success)", fontWeight: "bold" }}>✓</span>
                            <span>{s.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}



                  {/* 3. New Popular Nearby Spots (Dining/Shopping/Nature < 3km) */}
                  {searchResult.monument.nearbyPopularSpots && searchResult.monument.nearbyPopularSpots.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600", letterSpacing: "0.5px" }}>
                        POPULAR SIGHTS, CAFES & DINING NEARBY (&lt; 3 km)
                      </span>
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: "0.75rem"
                      }}>
                        {searchResult.monument.nearbyPopularSpots.map((spot, index) => (
                          <div key={index} className="glass-panel" style={{
                            padding: "1rem",
                            background: "rgba(255, 255, 255, 0.01)",
                            border: "1px solid var(--border-color)",
                            borderRadius: "var(--border-radius-sm)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.3rem"
                          }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                              <strong style={{ fontSize: "0.85rem", color: "#fff" }}>{spot.name}</strong>
                              <span style={{ fontSize: "0.65rem", color: "var(--secondary)", fontWeight: "700" }}>{spot.distance}</span>
                            </div>
                            <span style={{
                              fontSize: "0.6rem",
                              color: "var(--primary)",
                              background: "rgba(139, 92, 246, 0.08)",
                              padding: "0.1rem 0.4rem",
                              borderRadius: "4px",
                              alignSelf: "flex-start",
                              fontWeight: "bold",
                              textTransform: "uppercase",
                              border: "1px solid rgba(139, 92, 246, 0.15)"
                            }}>{spot.category}</span>
                            <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.25rem", lineHeight: "1.3" }}>
                              {spot.desc}
                            </p>
                            <a 
                              href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(searchResult.monument.name + ", " + searchResult.monument.city)}&destination=${encodeURIComponent(spot.name + ", " + searchResult.monument.city)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.3rem",
                                fontSize: "0.65rem",
                                color: "var(--secondary)",
                                textDecoration: "none",
                                marginTop: "0.6rem",
                                fontWeight: "600",
                                width: "fit-content",
                                transition: "color 0.2s"
                              }}
                              className="map-link-btn"
                            >
                              <Map size={12} /> Directions on Google Maps
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              )}

            </div>
          ) : (
            <div className="glass-panel" style={{
              padding: "4rem 2rem",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "1rem"
            }}>
              <Compass size={48} className="animate-float" style={{ color: "var(--secondary)" }} />
              <h4 style={{ fontSize: "1.2rem" }}>Destination Checker Ready</h4>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", maxWidth: "400px" }}>
                Type a destination site, input travel dates/time, and click check to run real-time predictions.
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
