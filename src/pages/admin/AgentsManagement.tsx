import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { subscribeToUsers } from "../../services/firestore";
import { getAllUsersLocal } from "../../offline/db";
import type { User } from "../../types";
import {
  Users,
  Search,
  X,
  ChevronLeft,
  Clock,
  Phone,
  Hash,
  LogIn,
  LogOut,
  History,
} from "lucide-react";

const C = {
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
  bgInput: "var(--bg-input)",
  bgSecondary: "var(--bg-secondary)",
  gold: "var(--gold)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  borderLight: "var(--border-light)",
  success: "var(--success)",
  danger: "var(--danger)",
  info: "var(--info)",
  warning: "var(--warning)",
};

const ONLINE_TIMEOUT_MS = 2 * 60 * 1000;

function secondsToHMS(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds };
}

export default function AgentsManagement() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const local = await getAllUsersLocal();
        setUsers(local.filter((u) => u.role === "agent"));
        setLoading(false);
      } catch (err) {
        console.error(err);
      }
    })();

    const unsub = subscribeToUsers((remote) => {
      setUsers(remote.filter((u) => u.role === "agent"));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const isAgentOnline = (u: User): boolean => {
    if (u.status !== "online") return false;
    if (!u.lastSeenAt) return false;
    return Date.now() - u.lastSeenAt < ONLINE_TIMEOUT_MS;
  };

  const filtered = useMemo(() => {
    let result = users;

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(
        (u) =>
          (u.name || "").toLowerCase().includes(q) ||
          (u.code || "").toLowerCase().includes(q) ||
          (u.employeeId || "").toLowerCase().includes(q) ||
          (u.phone || "").toLowerCase().includes(q)
      );
    }

    return [...result].sort((a, b) => {
      const aOnline = isAgentOnline(a) ? 1 : 0;
      const bOnline = isAgentOnline(b) ? 1 : 0;
      return bOnline - aOnline;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, query]);

  const stats = useMemo(() => {
    const online = users.filter((u) => isAgentOnline(u)).length;
    return {
      total: users.length,
      online,
      offline: users.length - online,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  return (
    <AdminLayout>
      <div style={{ marginBottom: "1rem" }}>
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.25rem",
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
          }}
        >
          <Users size={26} style={{ color: C.gold }} />
          إدارة العناصر
        </h1>
        <p
          style={{
            fontSize: "0.8rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          اضغط على البطاقة لعرض التفاصيل
        </p>
      </div>

      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.border}`,
          borderRadius: "12px",
          padding: "1rem",
          marginBottom: "1rem",
        }}
      >
        <div style={{ position: "relative", marginBottom: "0.75rem" }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم، الرمز، رمز العنصر، أو الموبايل..."
            style={{
              width: "100%",
              backgroundColor: C.bgInput,
              border: `2px solid ${C.border}`,
              borderRadius: "10px",
              padding: "0.75rem 2.5rem 0.75rem 0.85rem",
              color: C.textPrimary,
              fontSize: "0.9rem",
              fontWeight: "600",
              outline: "none",
              boxSizing: "border-box",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          />
          {query ? (
            <button
              onClick={() => setQuery("")}
              style={{
                position: "absolute",
                left: "0.75rem",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                cursor: "pointer",
                color: C.textMuted,
                padding: 0,
              }}
            >
              <X size={18} />
            </button>
          ) : (
            <Search
              size={18}
              style={{
                position: "absolute",
                left: "0.75rem",
                top: "50%",
                transform: "translateY(-50%)",
                color: C.textMuted,
              }}
            />
          )}
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <FilterChip
            label={`الكل (${stats.total})`}
            active={true}
            color={C.gold}
            onClick={() => setQuery("")}
          />
          <FilterChip
            label={`متصل (${stats.online})`}
            active={false}
            color={C.success}
            onClick={() => {}}
          />
          <FilterChip
            label={`غير متصل (${stats.offline})`}
            active={false}
            color={C.textMuted}
            onClick={() => {}}
          />
        </div>
      </div>

      {loading ? (
        <EmptyState text="جارٍ التحميل..." />
      ) : filtered.length === 0 ? (
        <EmptyState text="لا توجد عناصر" />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "0.85rem",
          }}
        >
          {filtered.map((u) => (
            <AgentCard
              key={u.code}
              user={u}
              isOnline={isAgentOnline(u)}
              onClick={() => navigate(`/admin/agents/${u.code}`)}
            />
          ))}
        </div>
      )}
    </AdminLayout>
  );
}

function AgentCard({
  user,
  isOnline,
  onClick,
}: {
  user: User;
  isOnline: boolean;
  onClick: () => void;
}) {
  const liveSeconds = useMemo(() => {
    const accumulated = user.accumulatedSeconds || 0;
    if (!isOnline || !user.currentSessionStart) {
      return accumulated;
    }
    const current = Math.floor((Date.now() - user.currentSessionStart) / 1000);
    return accumulated + current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isOnline]);

  const { hours, minutes, seconds } = secondsToHMS(liveSeconds);

  return (
    <button
      onClick={onClick}
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${isOnline ? "#10B981" : C.border}`,
        borderRadius: "14px",
        padding: "1rem",
        textAlign: "right",
        cursor: "pointer",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        transition: "all 0.2s",
        boxShadow: isOnline ? "0 0 16px rgba(16, 185, 129, 0.15)" : "none",
        width: "100%",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = C.bgCardHover;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = C.bgCard;
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
          marginBottom: "0.85rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
            flex: 1,
            minWidth: 0,
          }}
        >
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "10px",
              backgroundColor: isOnline
                ? "rgba(16, 185, 129, 0.2)"
                : "rgba(100, 116, 139, 0.15)",
              border: `2px solid ${
                isOnline ? "#10B981" : "rgba(100, 116, 139, 0.4)"
              }`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: isOnline ? C.success : C.textMuted,
              flexShrink: 0,
              fontSize: "1.2rem",
            }}
          >
            {isOnline ? "😀" : "😔"}
          </div>
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                fontSize: "0.95rem",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
                marginBottom: "0.15rem",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {user.name}
            </p>
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: "800",
                color: isOnline ? C.success : C.textMuted,
                padding: "0.15rem 0.5rem",
                borderRadius: "999px",
                backgroundColor: isOnline
                  ? "rgba(16, 185, 129, 0.2)"
                  : "rgba(100, 116, 139, 0.15)",
                border: `1px solid ${
                  isOnline ? "#10B981" : "rgba(100, 116, 139, 0.3)"
                }`,
              }}
            >
              {isOnline ? "متصل" : "غير متصل"}
            </span>
          </div>
        </div>

        <div
          style={{
            fontSize: "0.65rem",
            fontWeight: "800",
            color: C.gold,
            padding: "0.2rem 0.5rem",
            borderRadius: "6px",
            backgroundColor: "rgba(201, 162, 39, 0.1)",
            border: `1px solid ${C.gold}40`,
            flexShrink: 0,
          }}
          dir="ltr"
        >
          {user.employeeId || "—"}
        </div>
      </div>

      <div
        style={{
          backgroundColor: isOnline
            ? "rgba(16, 185, 129, 0.08)"
            : "rgba(100, 116, 139, 0.05)",
          border: `1px solid ${
            isOnline ? "rgba(16, 185, 129, 0.3)" : "rgba(100, 116, 139, 0.2)"
          }`,
          borderRadius: "10px",
          padding: "0.75rem",
          textAlign: "center",
          marginBottom: "0.75rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.3rem",
            marginBottom: "0.25rem",
          }}
        >
          <Clock size={12} style={{ color: isOnline ? C.success : C.textMuted }} />
          <span
            style={{
              fontSize: "0.65rem",
              color: C.textMuted,
              fontWeight: "700",
            }}
          >
            الوقت التراكمي
          </span>
        </div>
        <p
          style={{
            fontSize: "1.5rem",
            fontWeight: "800",
            color: isOnline ? C.success : C.textPrimary,
            margin: 0,
            fontFamily: "monospace",
            letterSpacing: "0.05em",
            direction: "ltr",
          }}
        >
          {String(hours).padStart(2, "0")}:
          {String(minutes).padStart(2, "0")}:
          {String(seconds).padStart(2, "0")}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: "0.4rem",
        }}
      >
        <MiniBox
          icon={<LogIn size={14} />}
          label="دخول"
          value={user.currentSessionStart ? "نشط" : "—"}
          color={isOnline ? C.success : C.textMuted}
        />
        <MiniBox
          icon={<LogOut size={14} />}
          label="خروج"
          value={!isOnline && user.lastSeenAt ? "قبل قليل" : "—"}
          color={C.danger}
        />
        <MiniBox
          icon={<History size={14} />}
          label="جلسات"
          value="—"
          color={C.info}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "0.5rem",
          marginTop: "0.75rem",
          paddingTop: "0.75rem",
          borderTop: `1px solid ${C.borderLight}`,
        }}
      >
        <InfoLine
          icon={<Hash size={12} />}
          label="الرمز"
          value={user.code}
        />
        <InfoLine
          icon={<Phone size={12} />}
          label="الهاتف"
          value={user.phone}
          mono
        />
      </div>
    </button>
  );
}

function FilterChip({
  label,
  active,
  color,
  onClick,
}: {
  label: string;
  active: boolean;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "0.5rem 0.9rem",
        borderRadius: "8px",
        fontWeight: "800",
        fontSize: "0.75rem",
        cursor: "pointer",
        border: active ? `2px solid ${color}` : `2px solid ${C.border}`,
        backgroundColor: active ? `${color}20` : "transparent",
        color: active ? color : C.textSecondary,
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
    >
      {label}
    </button>
  );
}

function MiniBox({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div
      style={{
        padding: "0.5rem 0.4rem",
        borderRadius: "8px",
        backgroundColor: C.bgSecondary,
        border: `1px solid ${C.borderLight}`,
        textAlign: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.2rem",
          color: color,
          marginBottom: "0.15rem",
        }}
      >
        {icon}
      </div>
      <p
        style={{
          fontSize: "0.6rem",
          color: C.textMuted,
          margin: 0,
          fontWeight: "700",
        }}
      >
        {label}
      </p>
      <p
        style={{
          fontSize: "0.75rem",
          color: color,
          margin: 0,
          fontWeight: "800",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {value}
      </p>
    </div>
  );
}

function InfoLine({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
      <span style={{ color: C.gold }}>{icon}</span>
      <span
        style={{
          fontSize: "0.65rem",
          color: C.textMuted,
          fontWeight: "700",
        }}
      >
        {label}:
      </span>
      <span
        style={{
          fontSize: "0.72rem",
          color: C.textPrimary,
          fontWeight: "800",
          fontFamily: mono ? "monospace" : "inherit",
        }}
        dir={mono ? "ltr" : "rtl"}
      >
        {value}
      </span>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "3rem 1rem",
        backgroundColor: C.bgCard,
        border: `2px dashed ${C.border}`,
        borderRadius: "12px",
        color: C.textMuted,
        fontSize: "0.9rem",
        fontWeight: "700",
      }}
    >
      {text}
    </div>
  );
}