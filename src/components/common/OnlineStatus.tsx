import { useState, useEffect } from "react";
import { useAuth } from "../../hooks/useAuth";

const ONLINE_TIMEOUT_MS = 2 * 60 * 1000;

export default function OnlineStatus() {
  const { user, role } = useAuth();
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(interval);
  }, []);

  if (!user) return null;

  // ⚡ الأدمن دايماً "متصل" إذا فاتح
  const isOnline =
    role === "admin"
      ? true
      : user.status === "online" &&
        user.lastSeenAt &&
        Date.now() - user.lastSeenAt < ONLINE_TIMEOUT_MS;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.4rem 0.9rem",
        borderRadius: "999px",
        backgroundColor: isOnline
          ? "rgba(16, 185, 129, 0.15)"
          : "rgba(100, 116, 139, 0.12)",
        border: `2px solid ${isOnline ? "#10B981" : "rgba(100, 116, 139, 0.4)"}`,
        boxShadow: isOnline
          ? "0 0 12px rgba(16, 185, 129, 0.4), inset 0 0 8px rgba(16, 185, 129, 0.08)"
          : "none",
        transition: "all 0.3s ease",
      }}
    >
      <span style={{ fontSize: "1rem" }}>{isOnline ? "😀" : "😔"}</span>
      <span
        style={{
          fontSize: "0.78rem",
          fontWeight: "800",
          color: isOnline ? "#10B981" : "#94A3B8",
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        }}
      >
        {isOnline ? "متصل" : "غير متصل"}
      </span>
    </div>
  );
}