import React from "react";
import { 
  Landmark, 
  Calendar, 
  MessageSquare, 
  Compass,
  Search,
  Shield,
  LogOut
} from "lucide-react";

export default function Sidebar({ activeTab, setActiveTab, userSession, onLogout }) {
  const isAdmin = userSession?.email === "admin@zyatra.gov.in";
  
  const navItems = [
    { id: "quick_search", label: "Destination Checker", icon: Search },
    { id: "planner", label: "Itinerary Planner", icon: Calendar },
    { id: "chatbot", label: "AI Tour Guide", icon: MessageSquare },
  ];

  if (isAdmin) {
    navItems.push({ id: "admin", label: "Tourism Dashboard", icon: Shield });
  }

  return (
    <aside className="glass-panel" style={{
      height: "calc(100vh - 2rem)",
      margin: "1rem",
      padding: "2rem 1.5rem",
      display: "flex",
      flexDirection: "column",
      gap: "2rem",
      position: "sticky",
      top: "1rem"
    }}>
      {/* Brand Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <img
          src="/logo.png"
          alt="Zyatra Logo"
          style={{
            width: "48px",
            height: "48px",
            objectFit: "cover",
            objectPosition: "center",
            borderRadius: "var(--border-radius-sm)",
            boxShadow: "0 0 15px rgba(139, 92, 246, 0.4)"
          }}
        />
        <div>
          <h1 style={{ fontSize: "1.3rem", fontWeight: "800", letterSpacing: "-0.5px" }} className="gradient-accent-text">Zyatra</h1>
          <p style={{
            fontSize: "0.6rem",
            color: "var(--text-muted)",
            fontStyle: "italic",
            fontWeight: "400",
            marginTop: "0.2rem",
            letterSpacing: "0.3px",
            lineHeight: "1.3",
            opacity: 0.75
          }}>Where Every Journey Has a Story.</p>
        </div>
      </div>

      <hr style={{ border: "none", borderTop: "1px solid var(--border-color)" }} />

      {/* Navigation List */}
      <nav style={{ display: "flex", flexDirection: "column", gap: "0.5rem", flexGrow: 1 }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "1rem",
                padding: "0.9rem 1.2rem",
                border: "none",
                borderRadius: "var(--border-radius-sm)",
                background: isActive ? "linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(6, 182, 212, 0.05) 100%)" : "transparent",
                color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                fontSize: "0.95rem",
                fontWeight: isActive ? "600" : "500",
                cursor: "pointer",
                textAlign: "left",
                transition: "all var(--transition-fast)",
                borderLeft: isActive ? "3px solid var(--primary)" : "3px solid transparent"
              }}
            >
              <Icon size={18} style={{ color: isActive ? "var(--primary)" : "inherit" }} />
              <span style={{ flexGrow: 1 }}>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Info Badge */}
      <div className="glass-panel" style={{
        padding: "1rem",
        borderRadius: "var(--border-radius-sm)",
        background: "rgba(255, 255, 255, 0.02)",
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        marginBottom: "1rem"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Compass size={14} style={{ color: "var(--secondary)" }} />
          <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)" }}>Travel Assistant</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Safety Indexing</span>
          <span style={{ fontSize: "0.7rem", color: "var(--success)", fontWeight: "bold" }}>Active</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Seeded Regions</span>
          <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: "500" }}>All India (4)</span>
        </div>
      </div>

      {/* User Profile & Logout */}
      <div style={{
        marginTop: "auto",
        padding: "1rem",
        borderRadius: "var(--border-radius-sm)",
        background: "rgba(255, 255, 255, 0.03)",
        border: "1px solid var(--border-color)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.5rem"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
          <div style={{
            width: "32px",
            height: "32px",
            background: "var(--primary)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontWeight: "bold",
            fontSize: "0.85rem",
            flexShrink: 0
          }}>
            {userSession?.name ? userSession.name.charAt(0).toUpperCase() : "T"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
            <span style={{ fontSize: "0.8rem", fontWeight: "600", color: "#fff", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
              {userSession?.name || "Traveler"}
            </span>
            <span style={{ fontSize: "0.65rem", color: "var(--text-muted)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
              {userSession?.email || ""}
            </span>
          </div>
        </div>
        <button
          onClick={onLogout}
          style={{
            background: "none",
            border: "none",
            color: "var(--text-muted)",
            cursor: "pointer",
            padding: "0.25rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "color var(--transition-fast)"
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = "#f87171"}
          onMouseLeave={(e) => e.currentTarget.style.color = "var(--text-muted)"}
          title="Log Out"
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
