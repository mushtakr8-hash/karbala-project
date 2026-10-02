import { useEffect, useState } from "react";
import {
  subscribeToSyncStatus,
  type SyncStatus,
} from "../../offline/sync";

export default function OnlineStatus() {
  const [status, setStatus] = useState<SyncStatus>({
    online: navigator.onLine,
    syncing: false,
    pending: 0,
    lastSyncAt: null,
    lastError: null,
  });

  useEffect(() => {
    const unsubscribe = subscribeToSyncStatus(setStatus);
    return unsubscribe;
  }, []);

  let bgColor = "rgba(16, 185, 129, 0.15)";
  let textColor = "#10B981";
  let borderColor = "rgba(16, 185, 129, 0.3)";
  let dot = "●";
  let label = "متصل";

  if (!status.online) {
    bgColor = "rgba(220, 38, 38, 0.15)";
    textColor = "#DC2626";
    borderColor = "rgba(220, 38, 38, 0.3)";
    dot = "●";
    label = "غير متصل";
  } else if (status.syncing) {
    bgColor = "rgba(245, 158, 11, 0.15)";
    textColor = "#F59E0B";
    borderColor = "rgba(245, 158, 11, 0.3)";
    dot = "●";
    label = "مزامنة...";
  } else if (status.pending > 0) {
    bgColor = "rgba(245, 158, 11, 0.15)";
    textColor = "#F59E0B";
    borderColor = "rgba(245, 158, 11, 0.3)";
    dot = "●";
    label = `${status.pending} معلّق`;
  }

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.375rem",
        padding: "0.25rem 0.625rem",
        borderRadius: "999px",
        backgroundColor: bgColor,
        border: `1px solid ${borderColor}`,
        color: textColor,
        fontSize: "0.7rem",
        fontWeight: "bold",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
    >
      <span style={{ fontSize: "0.5rem" }}>{dot}</span>
      <span>{label}</span>
    </div>
  );
}