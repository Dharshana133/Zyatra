import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import QuickSearch from "./components/QuickSearch";
import ItineraryPlanner from "./components/ItineraryPlanner";
import Chatbot from "./components/Chatbot";
import Login from "./components/Login";
import AdminDashboard from "./components/AdminDashboard";
import { Info } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "./utils/firebase";
import { monuments } from "./data/monuments";

function App() {
  const [activeTab, setActiveTab] = useState("quick_search");
  
  const getTodayDateString = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  // Set default trip date dynamically according to the current day
  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [userSession, setUserSession] = useState(null);

  // Load LIVE data from Firebase on boot
  useEffect(() => {
    async function loadLiveDatabase() {
      try {
        const querySnapshot = await getDocs(collection(db, "monuments"));
        const liveData = [];
        querySnapshot.forEach((doc) => {
          liveData.push(doc.data());
        });
        if (liveData.length > 0) {
          monuments.length = 0; // Clear local cache
          monuments.push(...liveData); // Inject live cloud data
          console.log(`Live DB Synced: ${liveData.length} monuments loaded from Firebase.`);
        }
      } catch (err) {
        console.error("Firebase Sync Failed, falling back to local array:", err);
      }
    }
    loadLiveDatabase();
  }, []);

  const renderActiveTab = () => {
    switch (activeTab) {
      case "quick_search":
        return (
          <QuickSearch 
            selectedDate={selectedDate} 
          />
        );
      case "planner":
        return (
          <ItineraryPlanner 
            selectedDate={selectedDate} 
            defaultInterests={userSession?.interests}
          />
        );
      case "chatbot":
        return (
          <Chatbot 
            selectedDate={selectedDate} 
          />
        );
      case "admin":
        return <AdminDashboard />;
      default:
        return (
          <QuickSearch 
            selectedDate={selectedDate} 
          />
        );
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("zyatra_chat_history");
    setUserSession(null);
  };

  if (!userSession) {
    return <Login onLogin={(session) => {
      sessionStorage.removeItem("zyatra_chat_history");
      setUserSession(session);
      setActiveTab("quick_search");
    }} />;
  }

  return (
    <div className="dashboard-grid">
      {/* Sidebar Navigation */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        userSession={userSession}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main style={{ 
        padding: "1.5rem 2rem 1.5rem 1rem", 
        maxHeight: "100vh", 
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: "1.5rem"
      }}>
        {/* Dynamic View Component */}
        <div style={{ flexGrow: 1 }}>
          {renderActiveTab()}
        </div>

        {/* Global Footer */}
        <footer style={{
          borderTop: "1px solid var(--border-color)",
          paddingTop: "1rem",
          marginTop: "auto",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.7rem",
          color: "var(--text-muted)"
        }}>
          <span>Zyatra AI Platform &copy; 2026. Ministry of Tourism & Culture, Government of India.</span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <Info size={10} /> Factoring: Weather India, IMD Pune Grid, National Holidays Datasets.
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
