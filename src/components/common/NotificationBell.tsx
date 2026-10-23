import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  X,
  Check,
  CheckCheck,
  AlertTriangle,
  UserPlus,
  Package,
  Trash2,
} from "lucide-react";
import type { Notification } from "../../data/notificationsDB";
import {
  subscribeToNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotificationRemote,
} from "../../services/notifications";
import { useAuth } from "../../hooks/useAuth";

const C = {
  bgCard: "var(--bg-card)",
  bgSecondary: "var(--bg-secondary)",
  gold: "var(--gold)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  success: "var(--success)",
  danger: "var(--danger)",
  info: "var(--info)",
  warning: "var(--warning)",
};

export default function NotificationBell() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;

    const userId = role === "admin" ? "admin" : user.code;

    const unsub = subscribeToNotifications(userId, (data) => {
      setNotifications(data);
    });

    return () => unsub();
  }, [user, role]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpen = (n: Notification) => {
    markNotificationRead(n.id);
    setOpen(false);
    if (role === "admin") {
      navigate(`/admin/cases/${n.caseId}`);
    } else {
      navigate(`/agent/case/${n.caseId}`);
    }
  };

  const handleMarkAllRead = async () => {
    const userId = role === "admin" ? "admin" : user?.code || "";
    await markAllNotificationsRead(userId);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteNotificationRemote(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div style={{ position: "relative" }} ref={dropdownRef}>
      {/* زر الجرس */}
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: "32px",
          height: "32px",
          borderRadius: "8px",
          backgroundColor:
            unreadCount > 0 ? "rgba(220, 38, 38, 0.15)" : C.bgCard,
          border:
            unreadCount > 0
              ? `2px solid ${C.danger}`
              : `1px solid ${C.border}`,
          color: unreadCount > 0 ? C.danger : C.gold,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          padding: 0,
          position: "relative",
        }}
        title="الإشعارات"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            style={{
              position: "absolute",
              top: "-6px",
              right: "-6px",
              minWidth: "18px",
              height: "18px",
              borderRadius: "999px",
              backgroundColor: C.danger,
              color: "#FFFFFF",
              fontSize: "0.65rem",
              fontWeight: "800",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 4px",
              border: "2px solid var(--bg-secondary)",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* القائمة المنسدلة */}
      {open && (
        <div
          style={{
            position: "fixed",
            top: "60px",
            right: "10px",
            left: "auto",
            width: "min(340px, calc(100vw - 20px))",
            maxHeight: "70vh",
            overflowY: "auto",
            backgroundColor: C.bgCard,
            border: `2px solid ${C.border}`,
            borderRadius: "12px",
            boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
            zIndex: 999999,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0.75rem",
              borderBottom: `1px solid ${C.border}`,
              position: "sticky",
              top: 0,
              backgroundColor: C.bgCard,
              zIndex: 2,
            }}
          >
            <span
              style={{
                fontSize: "0.85rem",
                fontWeight: "800",
                color: C.textPrimary,
              }}
            >
              الإشعارات ({unreadCount})
            </span>
            <div style={{ display: "flex", gap: "0.3rem" }}>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.2rem",
                    padding: "0.3rem 0.5rem",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "rgba(16, 185, 129, 0.15)",
                    color: C.success,
                    fontSize: "0.65rem",
                    fontWeight: "800",
                    cursor: "pointer",
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  }}
                >
                  <CheckCheck size={12} />
                  مقروء
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "rgba(220, 38, 38, 0.15)",
                  color: C.danger,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* القائمة */}
          {notifications.length === 0 ? (
            <div
              style={{
                padding: "2rem 1rem",
                textAlign: "center",
                color: C.textMuted,
                fontSize: "0.8rem",
                fontWeight: "700",
              }}
            >
              🔔 لا توجد إشعارات
            </div>
          ) : (
            <div>
              {notifications.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onOpen={handleOpen}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NotificationItem({
  notification,
  onOpen,
  onDelete,
}: {
  notification: Notification;
  onOpen: (n: Notification) => void;
  onDelete: (e: React.MouseEvent, id: string) => void;
}) {
  const isUrgent = notification.type === "case_urgent";
  const color = isUrgent
    ? C.danger
    : notification.type === "case_created"
    ? C.info
    : notification.type === "case_delivered"
    ? C.success
    : C.gold;

  const Icon =
    notification.type === "case_urgent"
      ? AlertTriangle
      : notification.type === "case_delivered"
      ? Package
      : UserPlus;

  return (
    <div
      onClick={() => onOpen(notification)}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "0.6rem",
        padding: "0.75rem",
        borderBottom: `1px solid ${C.border}`,
        cursor: "pointer",
        backgroundColor: notification.read
          ? "transparent"
          : "rgba(201, 162, 39, 0.05)",
        transition: "background-color 0.15s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = "rgba(201, 162, 39, 0.1)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = notification.read
          ? "transparent"
          : "rgba(201, 162, 39, 0.05)";
      }}
    >
      <div
        style={{
          width: "32px",
          height: "32px",
          borderRadius: "8px",
          backgroundColor: `${color}20`,
          border: `1px solid ${color}40`,
          color: color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={16} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontSize: "0.78rem",
            fontWeight: notification.read ? "600" : "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.15rem",
            lineHeight: "1.4",
          }}
        >
          {notification.message}
        </p>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            fontSize: "0.65rem",
            color: C.textMuted,
            fontWeight: "600",
            flexWrap: "wrap",
          }}
        >
          <span>{notification.fromUserName}</span>
          <span>•</span>
          <span>{getTimeAgo(notification.at)}</span>
          {!notification.read && (
            <>
              <span>•</span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.15rem",
                  color: C.gold,
                  fontWeight: "800",
                }}
              >
                <Check size={10} />
                جديد
              </span>
            </>
          )}
        </div>
      </div>

      <button
        onClick={(e) => onDelete(e, notification.id)}
        style={{
          width: "24px",
          height: "24px",
          borderRadius: "6px",
          border: "none",
          backgroundColor: "transparent",
          color: C.textMuted,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          flexShrink: 0,
        }}
        title="حذف"
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}

function getTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "الآن";
  if (minutes < 60) return `قبل ${minutes} د`;
  if (hours < 24) return `قبل ${hours} س`;
  if (days < 7) return `قبل ${days} ي`;
  return new Date(timestamp).toLocaleDateString("ar-IQ");
}