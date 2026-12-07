import React, { useState } from "react";
import { Lock, Mail, User, Compass, Sparkles, Sliders } from "lucide-react";
import { auth, db } from "../utils/firebase";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  sendEmailVerification
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";

export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Email Sent Status Overlay State
  const [showEmailSentOverlay, setShowEmailSentOverlay] = useState(false);
  const [sentEmail, setSentEmail] = useState("");
  
  // Registration preferences
  const [prefInterests, setPrefInterests] = useState({
    Architecture: 0.8,
    Spiritual: 0.5,
    History: 0.8,
    "Art & Craft": 0.4
  });

  const handleInterestChange = (category, val) => {
    setPrefInterests(prev => ({
      ...prev,
      [category]: parseFloat(val)
    }));
  };

  const withTimeout = (promise, ms = 5000) => {
    return Promise.race([
      promise,
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Firebase Database connection timed out. Please check if Firestore Database is created and enabled in your Firebase Console under 'Firestore Database'.")), ms)
      )
    ]);
  };

  /**
   * Load or initialize the user's profile in Firestore, falling back to local defaults
   * if Firestore security rules or connectivity block access.
   */
  const loadOrSyncUserProfile = async (user, fallbackName, fallbackInterests) => {
    try {
      const userRef = doc(db, "users", user.uid);
      const userDoc = await withTimeout(getDoc(userRef));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (!userData.emailVerified) {
          await withTimeout(setDoc(userRef, { emailVerified: true }, { merge: true }));
        }
        return {
          name: userData.name || fallbackName,
          interests: userData.interests || fallbackInterests
        };
      }

      const newProfile = {
        uid: user.uid,
        name: fallbackName,
        email: user.email,
        interests: fallbackInterests,
        emailVerified: true,
        createdAt: new Date().toISOString()
      };
      await withTimeout(setDoc(userRef, newProfile));
      return { name: fallbackName, interests: fallbackInterests };
    } catch (fsErr) {
      console.warn("Firestore profile sync unavailable, falling back to Auth session:", fsErr);
      return {
        name: user.displayName || fallbackName,
        interests: fallbackInterests
      };
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setError("");
    setInfoMessage("");
    setLoading(true);

    try {
      if (isRegister) {
        // 1. Create standard Firebase Auth user
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // 2. Dispatch the native verification link
        await sendEmailVerification(user);
        
        // 3. Prepare user profile document payload (unverified)
        const userData = {
          uid: user.uid,
          name: name || "Traveler",
          email: user.email,
          interests: prefInterests,
          emailVerified: false,
          createdAt: new Date().toISOString()
        };

        // 4. Save unverified profile in Firestore (non-blocking if Firestore rules reject)
        try {
          await withTimeout(setDoc(doc(db, "users", user.uid), userData));
        } catch (fsErr) {
          console.warn("Firestore profile creation skipped:", fsErr);
        }

        setSentEmail(user.email);
        setInfoMessage(`We've sent a verification email to ${user.email}. Please check your inbox and click the verification button in the email.`);
        setShowEmailSentOverlay(true);
      } else {
        // 1. Sign in user in Firebase Auth
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // 2. Verify link status
        if (!user.emailVerified) {
          // Trigger a new email verification link in case they missed the first one
          await sendEmailVerification(user);
          
          setSentEmail(user.email);
          setError(`Please verify your email before signing in. We've sent a verification link to ${user.email}.`);
          setShowEmailSentOverlay(true);
          setLoading(false);
          return;
        }

        // 3. Retrieve or sync user profile from Firestore (with local fallback)
        const profile = await loadOrSyncUserProfile(user, name || "Explorer", prefInterests);

        onLogin({
          uid: user.uid,
          email: user.email,
          name: profile.name,
          interests: profile.interests
        });
      }
    } catch (err) {
      console.error(err);
      let friendlyMessage = err.message;
      if (err.code === "auth/email-already-in-use") {
        friendlyMessage = "This email is already in use. Try signing in instead.";
      } else if (err.code === "auth/weak-password") {
        friendlyMessage = "Password should be at least 6 characters.";
      } else if (err.code === "auth/invalid-credential") {
        friendlyMessage = "Incorrect email or password. Please try again.";
      } else if (err.code === "auth/user-not-found") {
        friendlyMessage = "No user found with this email. Register first.";
      } else if (err.code === "auth/wrong-password") {
        friendlyMessage = "Incorrect password. Please try again.";
      } else if (err.code === "auth/too-many-requests") {
        friendlyMessage = "Access temporarily disabled due to many failed login attempts. Try again later.";
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setError("");
    setInfoMessage("");
    setLoading(true);
    try {
      const user = auth.currentUser;
      if (user) {
        // Force Firebase to sync local state with the backend server
        await user.reload();
        
        if (user.emailVerified) {
          const profile = await loadOrSyncUserProfile(user, name || "Traveler", prefInterests);

          const finalSession = {
            uid: user.uid,
            email: user.email,
            name: profile.name,
            interests: profile.interests
          };

          setShowEmailSentOverlay(false);
          onLogin(finalSession);
        } else {
          setError("Your email is still not verified. Please check your email inbox and click the verification button/link, then click here again.");
        }
      } else {
        setError("No authenticated user found. Please try logging in again.");
      }
    } catch (err) {
      setError("Failed to sync verification status: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendLink = async () => {
    setError("");
    setInfoMessage("");
    setLoading(true);
    try {
      const user = auth.currentUser;
      if (user) {
        await sendEmailVerification(user);
        setInfoMessage("Verification email has been resent to your address.");
      } else {
        setError("No authenticated user found. Try logging in again.");
      }
    } catch (err) {
      setError("Failed to resend email: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setError("");
    setInfoMessage("");
    onLogin({
      email: "demo@zyatra.gov.in",
      name: "Heritage Explorer",
      interests: {
        Architecture: 0.9,
        Spiritual: 0.3,
        History: 0.9,
        "Art & Craft": 0.5
      }
    });
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "2rem",
      position: "relative",
      overflow: "hidden"
    }}>
      {/* Background radial effects */}
      <div style={{
        position: "absolute",
        top: "20%",
        left: "15%",
        width: "350px",
        height: "350px",
        background: "rgba(139, 92, 246, 0.12)",
        borderRadius: "50%",
        filter: "blur(80px)",
        pointerEvents: "none"
      }} />
      <div style={{
        position: "absolute",
        bottom: "20%",
        right: "15%",
        width: "350px",
        height: "350px",
        background: "rgba(6, 182, 212, 0.08)",
        borderRadius: "50%",
        filter: "blur(80px)",
        pointerEvents: "none"
      }} />

      {/* Main Form Box */}
      <div className="glass-panel animate-fade-in" style={{
        width: "100%",
        maxWidth: isRegister ? "520px" : "440px",
        padding: "2.5rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.75rem",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
        border: "1px solid rgba(255, 255, 255, 0.08)"
      }}>
        {/* Brand Header */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "0.5rem" }}>
          <img
            src="/logo.png"
            alt="Zyatra Logo"
            style={{
              width: "90px",
              height: "90px",
              objectFit: "cover",
              objectPosition: "center",
              borderRadius: "var(--border-radius-md)",
              boxShadow: "0 0 30px rgba(139, 92, 246, 0.5)",
              marginBottom: "0.5rem"
            }}
          />
          <h2 style={{ fontSize: "1.75rem", fontWeight: "800", letterSpacing: "-0.5px" }} className="gradient-accent-text">Zyatra</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontStyle: "italic", maxWidth: "340px" }}>
            Where Every Journey Has a Story.
          </p>
        </div>

        {/* Tab Selection */}
        <div style={{
          display: "flex",
          background: "var(--bg-tertiary)",
          padding: "0.25rem",
          borderRadius: "var(--border-radius-sm)",
          border: "1px solid var(--border-color)"
        }}>
          <button
            onClick={() => {
              setIsRegister(false);
              setError("");
              setInfoMessage("");
            }}
            style={{
              flex: 1,
              padding: "0.6rem",
              border: "none",
              background: !isRegister ? "rgba(255,255,255,0.05)" : "transparent",
              color: !isRegister ? "#fff" : "var(--text-muted)",
              fontWeight: "600",
              fontSize: "0.85rem",
              borderRadius: "4px",
              cursor: "pointer",
              transition: "all var(--transition-fast)"
            }}
          >
            Sign In
          </button>
          <button
            onClick={() => {
              setIsRegister(true);
              setError("");
              setInfoMessage("");
            }}
            style={{
              flex: 1,
              padding: "0.6rem",
              border: "none",
              background: isRegister ? "rgba(255,255,255,0.05)" : "transparent",
              color: isRegister ? "#fff" : "var(--text-muted)",
              fontWeight: "600",
              fontSize: "0.85rem",
              borderRadius: "4px",
              cursor: "pointer",
              transition: "all var(--transition-fast)"
            }}
          >
            Register
          </button>
        </div>

        {/* Info/Success Message */}
        {infoMessage && !showEmailSentOverlay && (
          <div style={{
            background: "rgba(16, 185, 129, 0.1)",
            border: "1px solid rgba(16, 185, 129, 0.2)",
            color: "#34d399",
            padding: "0.75rem 1rem",
            borderRadius: "var(--border-radius-sm)",
            fontSize: "0.8rem",
            lineHeight: "1.4"
          }}>
            {infoMessage}
          </div>
        )}

        {/* Error Message */}
        {error && !showEmailSentOverlay && (
          <div style={{
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            color: "#f87171",
            padding: "0.75rem 1rem",
            borderRadius: "var(--border-radius-sm)",
            fontSize: "0.8rem",
            lineHeight: "1.4"
          }}>
            {error}
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
          {isRegister && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Full Name</label>
              <div style={{ position: "relative" }}>
                <User size={14} style={{ position: "absolute", left: "0.8rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                <input
                  type="text"
                  placeholder="Rahul Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    background: "var(--bg-tertiary)",
                    border: "1px solid var(--border-color)",
                    color: "#fff",
                    padding: "0.7rem 0.7rem 0.7rem 2.2rem",
                    borderRadius: "var(--border-radius-sm)",
                    outline: "none",
                    fontSize: "0.85rem"
                  }}
                />
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Email Address</label>
            <div style={{ position: "relative" }}>
              <Mail size={14} style={{ position: "absolute", left: "0.8rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
              <input
                type="email"
                placeholder="explorer@zyatra.gov.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  width: "100%",
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "#fff",
                  padding: "0.7rem 0.7rem 0.7rem 2.2rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none",
                  fontSize: "0.85rem"
                }}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Password</label>
            <div style={{ position: "relative" }}>
              <Lock size={14} style={{ position: "absolute", left: "0.8rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{
                  width: "100%",
                  background: "var(--bg-tertiary)",
                  border: "1px solid var(--border-color)",
                  color: "#fff",
                  padding: "0.7rem 0.7rem 0.7rem 2.2rem",
                  borderRadius: "var(--border-radius-sm)",
                  outline: "none",
                  fontSize: "0.85rem"
                }}
              />
            </div>
          </div>

          {/* Preference slider profiling on Registration */}
          {isRegister && (
            <div style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.8rem",
              borderTop: "1px solid var(--border-color)",
              paddingTop: "1rem",
              marginTop: "0.3rem"
            }}>
              <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "600", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                <Sliders size={12} style={{ color: "var(--primary)" }} /> Setup Travel Profile Interests
              </span>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                {Object.entries(prefInterests).map(([category, val]) => (
                  <div key={category} style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.65rem" }}>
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
                        height: "3px"
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ width: "100%", justifyContent: "center", padding: "0.8rem", marginTop: "0.5rem" }}
          >
            {loading ? "Processing..." : (isRegister ? "Create Account & Verify" : "Access Dashboard")}
            {!loading && <Sparkles size={16} />}
          </button>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            style={{
              width: "100%",
              background: "transparent",
              border: "1px dashed var(--border-color)",
              color: "var(--text-muted)",
              padding: "0.6rem",
              borderRadius: "var(--border-radius-sm)",
              fontSize: "0.85rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              transition: "all var(--transition-fast)",
              marginTop: "0.5rem"
            }}
            onMouseEnter={(e) => {
              e.target.style.borderColor = "var(--primary)";
              e.target.style.color = "#fff";
            }}
            onMouseLeave={(e) => {
              e.target.style.borderColor = "var(--border-color)";
              e.target.style.color = "var(--text-muted)";
            }}
          >
            <Compass size={14} /> Try Demo Bypass (No verification)
          </button>
        </form>
      </div>

      {/* Centered Email Verification Overlay Modal */}
      {showEmailSentOverlay && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          background: "rgba(15, 10, 28, 0.85)",
          backdropFilter: "blur(12px)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem"
        }}>
          <div className="glass-panel animate-fade-in" style={{
            width: "100%",
            maxWidth: "400px",
            padding: "2.5rem",
            display: "flex",
            flexDirection: "column",
            gap: "1.5rem",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.6)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            textAlign: "center"
          }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
              <Mail size={40} style={{ color: "var(--primary)", marginBottom: "0.5rem" }} />
              <h3 style={{ fontSize: "1.5rem", fontWeight: "800", color: "#fff" }}>
                Verify Your Email
              </h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", lineHeight: "1.5" }}>
                We've sent an activation link to:<br />
                <strong style={{ color: "#fff" }}>{sentEmail}</strong>
              </p>
              <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontStyle: "italic", marginTop: "0.25rem" }}>
                Please check your inbox (and spam folder) and click the verification button in the email to activate your account.
              </p>
            </div>

            {error && (
              <div style={{
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
                color: "#f87171",
                padding: "0.75rem",
                borderRadius: "var(--border-radius-sm)",
                fontSize: "0.8rem",
                textAlign: "left"
              }}>
                {error}
              </div>
            )}

            {infoMessage && (
              <div style={{
                background: "rgba(16, 185, 129, 0.1)",
                border: "1px solid rgba(16, 185, 129, 0.2)",
                color: "#34d399",
                padding: "0.75rem",
                borderRadius: "var(--border-radius-sm)",
                fontSize: "0.8rem"
              }}>
                {infoMessage}
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckVerification}
              className="btn-primary"
              disabled={loading}
              style={{ width: "100%", justifyContent: "center", padding: "0.8rem" }}
            >
              {loading ? "Checking Status..." : "I've Verified My Email"}
              <Sparkles size={16} />
            </button>

            <button
              type="button"
              onClick={handleResendLink}
              disabled={loading}
              style={{
                width: "100%",
                background: "transparent",
                border: "1px solid var(--border-color)",
                color: "#fff",
                padding: "0.6rem",
                borderRadius: "var(--border-radius-sm)",
                fontSize: "0.85rem",
                cursor: "pointer",
                fontWeight: "600",
                transition: "all var(--transition-fast)"
              }}
              onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.05)"}
              onMouseLeave={(e) => e.target.style.background = "transparent"}
            >
              {loading ? "Sending..." : "Resend Verification Email"}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowEmailSentOverlay(false);
                setError("");
                setInfoMessage("");
              }}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                fontSize: "0.8rem",
                textDecoration: "underline",
                marginTop: "0.5rem"
              }}
            >
              Cancel and Sign In
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
