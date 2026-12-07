import React, { useState, useRef, useEffect } from "react";
import { monuments } from "../data/monuments";
import { predictCrowdDensity } from "../utils/crowdEngine";
import { simulateWeather } from "../data/weather";
import { getFestivalCrowdMultiplier } from "../data/festivals";
import { 
  MessageSquare, 
  Send, 
  Sparkles, 
  Compass, 
  Landmark, 
  Clock, 
  HelpCircle,
  TrendingUp,
  MapPin
} from "lucide-react";
import { askGeminiGuide } from "../utils/geminiService";

export default function Chatbot({ selectedDate }) {
  const [messages, setMessages] = useState(() => {
    const saved = sessionStorage.getItem("zyatra_chat_history");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse saved chat history", e);
      }
    }
    return [
      {
        sender: "bot",
        text: "Namaste! I am Zyatra, your AI Cultural Guide. Ask me anything about Indian heritage monuments, ticket fees, opening schedules, or crowd forecasts. How can I assist your travels today?",
        type: "text"
      }
    ];
  });
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);
  // Gemini is always active via VITE_GEMINI_API_KEY in .env
  const isGeminiActive = true;

  // Persist messages to sessionStorage
  useEffect(() => {
    sessionStorage.setItem("zyatra_chat_history", JSON.stringify(messages));
  }, [messages]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const quickPrompts = [
    { label: "Taj Mahal closed days?", query: "When is Taj Mahal closed and how much is the ticket price?" },
    { label: "Best time for Hampi ruins?", query: "What is the best hour to visit Hampi ruins to avoid crowds?" },
    { label: "How does rain affect Ajanta Caves?", query: "How does monsoon rain impact visitor density at Ajanta Caves?" },
    { label: "Suggest an Agra itinerary", query: "Suggest a 2-day optimized tour around Agra and Fatehpur Sikri." }
  ];

  // AI Response generator based on keywords
  const generateBotResponse = async (query) => {
    const q = query.toLowerCase().trim();
    let responseText = "";
    
    // 1. Dynamic search of the monuments database (supports all 129 monuments)
    const matchedMon = monuments.find(m => {
      const nameClean = m.name.toLowerCase();
      const cityClean = m.city.toLowerCase();
      return q.includes(nameClean) || 
             q.includes(m.id.toLowerCase().replace(/_/g, ' ')) ||
             (nameClean.length > 5 && q.includes(nameClean.slice(0, Math.floor(nameClean.length * 0.8))));
    });

    if (matchedMon) {
      const targetDateObj = new Date(selectedDate);
      if (q.includes("tomorrow")) {
        targetDateObj.setDate(targetDateObj.getDate() + 1);
      }
      const targetDateStr = targetDateObj.toISOString().split("T")[0];
      const pred = await predictCrowdDensity({ monumentId: matchedMon.id, dateStr: targetDateStr, hourStr: "10:00" });
      const weather = simulateWeather(matchedMon.state, matchedMon.city, targetDateStr);
      const dayName = targetDateObj.toLocaleDateString("en-US", { weekday: "long" });
      const isClosed = matchedMon.closedOn.includes(dayName);
      const nearbySpots = matchedMon.nearbyPopularSpots || matchedMon.nearbyPlaces || [];
      const bestHours = matchedMon.hourlyDistribution
        ? Object.entries(matchedMon.hourlyDistribution)
            .sort((a, b) => a[1] - b[1])
            .slice(0, 2)
            .map(([hr]) => hr)
            .join(", ")
        : matchedMon.openingHours.open;

      responseText = `Here is the live travel guide profile for **${matchedMon.name}** (${matchedMon.city}, ${matchedMon.state}):\n\n` +
        `🏛️ **Heritage Overview**: ${matchedMon.historicalSignificance}\n\n` +
        `🕒 **Operating Hours**: ${matchedMon.openingHours.open} - ${matchedMon.openingHours.close} (Closed on: **${matchedMon.closedOn.length > 0 ? matchedMon.closedOn.join(', ') : "Open daily"}**).\n` +
        `⏰ **Best Time to Visit (Lowest Crowds)**: Around **${bestHours}**.\n` +
        `📅 **Status on ${targetDateStr} (${dayName})**: **${isClosed ? "CLOSED (Weekly Off)" : "OPERATIONAL"}**.\n` +
        `🎟️ **Entry Fees**: Indian Citizens: ₹${matchedMon.ticketPrice.indian} | Foreigners: ₹${matchedMon.ticketPrice.foreigner}.\n` +
        `📈 **Midday Crowd Forecast**: Projected **${pred.densityLevel}** crowding (Carrying Capacity: ${matchedMon.capacity.toLocaleString()} visitors/day).\n` +
        `🌦️ **Weather Forecast**: ${weather.temp}°C, ${weather.condition} (${weather.description}).` +
        (nearbySpots.length > 0
          ? `\n\n📍 **Popular Spots Nearby (< 3 km)**:\n` +
            nearbySpots.map(s => `* **${s.name}** (${s.distance} - ${s.category}): ${s.desc}`).join('\n')
          : "");

      return responseText;
    }

    // 2. Fallbacks for generic inquiries
    // 2.1 Hampi ruins inquiry
    if (q.includes("hampi") || q.includes("ruin")) {
      const hampi = monuments.find(m => m.id === "hampi_ruins") || monuments[0];
      const weather = simulateWeather(hampi.state, hampi.city, selectedDate);
      responseText = `For the **Hampi Monument Complex** (Karnataka), the ruins span over 4,100 hectares. \n\n* **Weather forecast today**: ${weather.temp}°C, ${weather.condition} (${weather.description}).\n* **Crowd advice**: Since it is mostly an outdoor heritage site, midday heat can be intense. We recommend visiting between **06:00 AM - 08:30 AM** or after **04:00 PM**. \n* **Historical significance**: It was the grand medieval capital of the Vijayanagara Empire (14th century) and features the famous Vitthala Temple stone chariot.`;
    }
    // 2.2 Ajanta/Ellora Caves / rain impact
    else if (q.includes("cave") || q.includes("ajanta") || q.includes("ellora") || q.includes("rain") || q.includes("monsoon")) {
      const ajanta = monuments.find(m => m.id === "ajanta_caves") || monuments[0];
      if (q.includes("rain") || q.includes("monsoon") || q.includes("weather")) {
        responseText = `Monsoon rainfall (June to September) has opposite effects on indoor vs. outdoor sites:\n\n1. **Outdoor monuments** (like Ellora Kailasa temple, Amer Fort) see a **65% drop** in visitor volumes due to heavy rain. \n2. **Confined cave sites** (like Ajanta Caves) see a **15% increase** as travelers seek overhead shelter, leading to high humidity and queuing inside the caves.\n\n*Safety Advisory:* Heavy monsoon rains can make the rock-cut stairs at Ajanta slippery. Keep a flashlight handy!`;
      } else {
        responseText = `The **Ajanta and Ellora Caves** near Aurangabad (Maharashtra) are rock-cut masterpieces:\n\n* **Ajanta** (30 caves, closed **Mondays**) is famous for ancient Buddhist fresco paintings. Carrying capacity is low (${ajanta.capacity} daily limit) due to narrow passages.\n* **Ellora** (34 caves, closed **Tuesdays**) features Cave 16 (Kailasa Temple), the largest monolithic rock excavation in the world.`;
      }
    }
    // 2.3 Suggest tour/itinerary
    else if (q.includes("itinerary") || q.includes("suggest") || q.includes("tour") || q.includes("agra") || q.includes("trip")) {
      responseText = `Here is a crowd-optimized **2-Day Golden Triangle (Agra focal) Itinerary** starting on **${selectedDate}**:\n\n* **Day 1: Taj Mahal & Agra Fort**\n  * **06:00 AM**: Visit Taj Mahal (optimal timing, low crowding, pleasant sunrise view).\n  * **11:00 AM**: Agra Fort museum gallery (indoor section avoids the midday sun).\n  * **04:30 PM**: Mehtab Bagh gardens (gorgeous sunset view of Taj Mahal across the river).\n\n* **Day 2: Fatehpur Sikri & Local Crafts**\n  * **08:30 AM**: Travel to Fatehpur Sikri (40km drive, ~50 mins). Visit Akbar's palace and Buland Darwaza.\n  * **03:00 PM**: Marble inlay craft demonstration in Agra Old Bazaar.`;
    }
    // Default response
    else {
      responseText = `That's an interesting question! I am happy to help you explore India's rich history. My database contains 129 heritage monuments across Karnataka, Gujarat, Madhya Pradesh, Rajasthan, and Tamil Nadu.\n\nTo get instant live crowd forecasts, ticket pricing, and weather warnings, try asking about a specific site (for example: **"Mysore Palace"**, **"Gol Gumbaz"**, or **"Sanchi Stupa"**).\n\nWhat heritage site can I query for you?`;
    }

    return responseText;
  };

  const handleSend = async (textToSend) => {
    if (!textToSend.trim()) return;

    // Add user message
    setMessages(prev => [...prev, { sender: "user", text: textToSend }]);
    setInputValue("");
    setIsTyping(true);

    if (isGeminiActive) {
      try {
        const q = textToSend.toLowerCase();

        // Strict matching — only match by full monument name or exact city name (no fuzzy partial matches)
        const matchedMon = monuments.find(m => {
          const name = m.name.toLowerCase();
          const city = m.city.toLowerCase();
          const idClean = m.id.toLowerCase().replace(/_/g, ' ');
          return q.includes(name) || q.includes(idClean) || q === city || q.includes(`in ${city}`) || q.includes(`near ${city}`) || q.includes(`at ${city}`) || q.includes(`of ${city}`) || q.startsWith(city);
        });

        // Also detect if the query mentions a specific city and inject that as location context
        const cityKeywords = ["coimbatore", "madurai", "chennai", "mysore", "hampi", "agra", "jaipur", "delhi", "mumbai", "varanasi", "khajuraho", "ajanta", "ellora", "pattadakal", "badami", "aihole", "somnath", "dwarka", "modhera"];
        const mentionedCity = cityKeywords.find(c => q.includes(c));

        const reply = await askGeminiGuide(textToSend, messages, matchedMon, mentionedCity, selectedDate);
        setMessages(prev => [...prev, { sender: "bot", text: reply }]);
      } catch (err) {
        console.warn("Gemini unavailable, falling back to local Zyatra guide:", err.message);
        const fallbackReply = await generateBotResponse(textToSend);
        const notice = err.message === "API_KEY_MISSING"
          ? "_(Using Zyatra Local Heritage Guide — add `VITE_GEMINI_API_KEY` to `.env` for live Gemini AI replies.)_\n\n"
          : `_(Gemini API unavailable: ${err.message} — answered using Zyatra Local Heritage Guide.)_\n\n`;
        setMessages(prev => [...prev, { sender: "bot", text: `${notice}${fallbackReply}` }]);
      } finally {
        setIsTyping(false);
      }
    } else {
      setTimeout(async () => {
        const response = await generateBotResponse(textToSend);
        setMessages(prev => [...prev, { sender: "bot", text: response }]);
        setIsTyping(false);
      }, 1000);
    }
  };

  return (
    <div className="glass-panel animate-fade-in" style={{
      display: "grid",
      gridTemplateRows: "auto 1fr auto",
      height: "calc(100vh - 120px)",
      maxHeight: "680px",
      position: "relative"
    }}>
      {/* Top Banner */}
      <div style={{
        padding: "1.25rem 1.5rem",
        borderBottom: "1px solid var(--border-color)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div style={{
            background: "rgba(139, 92, 246, 0.1)",
            padding: "0.5rem",
            borderRadius: "50%"
          }}>
            <MessageSquare size={20} style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <h3 style={{ fontSize: "1.1rem" }}>Zyatra Cultural Travel Agent</h3>
            <span style={{ fontSize: "0.7rem", color: "var(--success)", fontWeight: "600", display: "flex", alignItems: "center", gap: "0.25rem" }}>
              <span style={{ width: "6px", height: "6px", background: "var(--success)", borderRadius: "50%" }} /> Online Guide active
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <MapPin size={12} /> Sync Date: <strong>{selectedDate}</strong>
          </div>
          <div style={{
            background: "rgba(139, 92, 246, 0.12)",
            border: "1px solid rgba(139, 92, 246, 0.3)",
            borderRadius: "var(--border-radius-sm)",
            padding: "0.3rem 0.6rem",
            fontSize: "0.65rem",
            fontWeight: "700",
            color: "var(--primary)",
            letterSpacing: "0.04em",
            display: "flex",
            alignItems: "center",
            gap: "0.3rem"
          }}>
            <Sparkles size={10} /> Powered by Gemini
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div style={{
        padding: "1.5rem",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: "1rem"
      }}>
        {messages.map((msg, idx) => {
          const isUser = msg.sender === "user";
          return (
            <div 
              key={idx}
              style={{
                display: "flex",
                justifyContent: isUser ? "flex-end" : "flex-start"
              }}
            >
              <div style={{
                maxWidth: "75%",
                background: isUser ? "linear-gradient(135deg, var(--primary) 0%, #7c3aed 100%)" : "rgba(255,255,255,0.03)",
                border: isUser ? "none" : "1px solid var(--border-color)",
                padding: "1rem 1.25rem",
                borderRadius: "var(--border-radius-sm)",
                color: isUser ? "#fff" : "var(--text-secondary)",
                boxShadow: isUser ? "0 4px 15px rgba(139, 92, 246, 0.2)" : "none"
              }}>
                <span style={{ 
                  fontSize: "0.6rem", 
                  fontWeight: "700", 
                  textTransform: "uppercase", 
                  color: isUser ? "rgba(255,255,255,0.7)" : "var(--primary)",
                  display: "block",
                  marginBottom: "0.25rem"
                }}>
                  {isUser ? "Traveler" : "Zyatra Guide"}
                </span>

                {/* Simulated Markdown renderer */}
                <div style={{ 
                  fontSize: "0.85rem", 
                  lineHeight: "1.5",
                  whiteSpace: "pre-line"
                }}>
                  {msg.text.split("\n").map((line, lIdx) => {
                    // Check bold markers **text**
                    let renderedLine = line;
                    const boldRegex = /\*\*(.*?)\*\*/g;
                    let match;
                    let parts = [];
                    let lastIndex = 0;
                    
                    while ((match = boldRegex.exec(line)) !== null) {
                      parts.push(line.substring(lastIndex, match.index));
                      parts.push(<strong key={match.index} style={{ color: isUser ? "#fff" : "#fff" }}>{match[1]}</strong>);
                      lastIndex = boldRegex.lastIndex;
                    }
                    parts.push(line.substring(lastIndex));
                    
                    // Render list bullets if any
                    const isBullet = line.trim().startsWith("*");
                    
                    return (
                      <p key={lIdx} style={{ 
                        margin: 0, 
                        paddingLeft: isBullet ? "1rem" : "0",
                        textIndent: isBullet ? "-1rem" : "0",
                        marginBottom: "0.4rem" 
                      }}>
                        {parts.length > 1 ? parts : renderedLine}
                      </p>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}

        {isTyping && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid var(--border-color)",
              padding: "0.75rem 1.25rem",
              borderRadius: "var(--border-radius-sm)",
              color: "var(--text-muted)",
              fontSize: "0.8rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem"
            }}>
              <Sparkles size={14} className="animate-float" style={{ color: "var(--primary)" }} />
              Zyatra is inspecting datasets...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Quick Prompts & Text Input */}
      <div style={{
        padding: "1.25rem 1.5rem",
        borderTop: "1px solid var(--border-color)",
        background: "rgba(10, 11, 16, 0.5)",
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem"
      }}>
        {/* Quick chip buttons */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {quickPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(prompt.query)}
              style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px solid var(--border-color)",
                color: "var(--text-secondary)",
                padding: "0.35rem 0.75rem",
                borderRadius: "15px",
                fontSize: "0.75rem",
                cursor: "pointer",
                transition: "all var(--transition-fast)"
              }}
              onMouseEnter={(e) => {
                e.target.style.borderColor = "var(--primary)";
                e.target.style.background = "rgba(139, 92, 246, 0.05)";
              }}
              onMouseLeave={(e) => {
                e.target.style.borderColor = "var(--border-color)";
                e.target.style.background = "rgba(255,255,255,0.02)";
              }}
            >
              {prompt.label}
            </button>
          ))}
        </div>

        {/* Input bar */}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <input 
            type="text" 
            placeholder="Type a question (e.g., 'Is Taj Mahal open today?', 'Hampi crowds')"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend(inputValue)}
            style={{
              flexGrow: 1,
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
              padding: "0.75rem 1rem",
              borderRadius: "var(--border-radius-sm)",
              outline: "none",
              fontSize: "0.85rem",
              transition: "all var(--transition-fast)"
            }}
            onFocus={(e) => e.target.style.borderColor = "var(--primary)"}
            onBlur={(e) => e.target.style.borderColor = "var(--border-color)"}
          />
          <button 
            onClick={() => handleSend(inputValue)}
            className="btn-primary"
            style={{ padding: "0.75rem 1.25rem" }}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
