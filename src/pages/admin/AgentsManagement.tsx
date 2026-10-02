import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { subscribeToUsers, createUser } from "../../services/firestore";
import { saveUserLocal, getSessionsByAgent } from "../../offline/db";
import { db } from "../../firebase/config";
import { collection, query, where, getDocs } from "firebase/firestore";
import type { User, Session } from "../../types";
import toast from "react-hot-toast";
import {
  Users,
  Search,
  Plus,
  X,
  User as UserIcon,
  Phone,
  Hash,
  Activity,
  Clock,
  Save,
  ChevronLeft,
  BadgeCheck,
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
  goldLight: "var(--gold-light)",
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

type FilterType = "all" | "online" | "offline";

export function getEffectiveStatus(user: User): "online" | "offline" {
  if (user.status !== "online") return "offline";
  const now = Date.now();
  const lastSeen = user.lastSeenAt || 0;
  if (now - lastSeen > ONLINE_TIMEOUT_MS) return "offline";
  return "online";
}

export default function AgentsManagement() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [users, setUsers] = useState<User[]>([]);
  const [sessionsMap, setSessionsMap] = useState<Record<string, Session[]>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const initialFilter = (searchParams.get("filter") as FilterType) || "all";
  const [filter, setFilter] = useState<FilterType>(initialFilter);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const urlFilter = (searchParams.get("filter") as FilterType) || "all";
    setFilter(urlFilter);
  }, [searchParams]);

  useEffect(() => {
    const unsubscribe = subscribeToUsers((remote) => {
      setUsers(remote);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // ⚡ تحميل جلسات كل عنصر
  useEffect(() => {
    const loadSessions = async () => {
      const agents = users.filter((u) => u.role === "agent");
      const map: Record<string, Session[]> = {};

      for (const agent of agents) {
        try {
          // حاول من Firebase أولاً
          const q = query(
            collection(db, "sessions"),
            where("agentCode", "==", agent.code)
          );
          const snap = await getDocs(q);
          const firebaseSessions = snap.docs.map(
            (d) => d.data() as Session
          );

          if (firebaseSessions.length > 0) {
            map[agent.code] = firebaseSessions.sort(
              (a, b) => b.loginAt - a.loginAt
            );
          } else {
            // احتياطي: من IndexedDB
            const localSessions = await getSessionsByAgent(agent.code);
            map[agent.code] = localSessions;
          }
        } catch (err) {
          console.warn(`Sessions load failed for ${agent.code}:`, err);
          try {
            const localSessions = await getSessionsByAgent(agent.code);
            map[agent.code] = localSessions;
          } catch {
            map[agent.code] = [];
          }
        }
      }

      setSessionsMap(map);
    };

    if (users.length > 0) {
      loadSessions();
    }
  }, [users]);

  const filteredUsers = useMemo(() => {
    let result = users.filter((u) => u.role === "agent");

    if (filter === "online") {
      result = result.filter((u) => getEffectiveStatus(u) === "online");
    } else if (filter === "offline") {
      result = result.filter((u) => getEffectiveStatus(u) === "offline");
    }

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.code.includes(q) ||
          u.phone.includes(q) ||
          (u.employeeId && u.employeeId.toLowerCase().includes(q))
      );
    }

    return result.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  }, [users, query, filter]);

  const stats = useMemo(() => {
    const agents = users.filter((u) => u.role === "agent");
    return {
      total: agents.length,
      online: agents.filter((u) => getEffectiveStatus(u) === "online").length,
      offline: agents.filter((u) => getEffectiveStatus(u) === "offline")
        .length,
    };
  }, [users]);

  const filters: { key: FilterType; label: string; color: string }[] = [
    { key: "all", label: `الكل (${stats.total})`, color: C.gold },
    { key: "online", label: `متصل (${stats.online})`, color: C.success },
    {
      key: "offline",
      label: `غير متصل (${stats.offline})`,
      color: C.textMuted,
    },
  ];

  return (
    <AdminLayout>
      <div style={{ marginBottom: "1.25rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            flexWrap: "wrap",
            marginBottom: "0.35rem",
          }}
        >
          <h1
            style={{
              fontSize: "clamp(1.2rem, 2vw, 1.8rem)",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
            }}
          >
            <Users size={28} style={{ color: C.gold }} />
            إدارة العناصر
          </h1>

          <button
            onClick={() => setShowAdd(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.7rem 1.25rem",
              borderRadius: "10px",
              border: "none",
              background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
              color: "#0A1420",
              fontWeight: "800",
              fontSize: "0.85rem",
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              boxShadow: "0 4px 16px rgba(201, 162, 39, 0.3)",
            }}
          >
            <Plus size={18} />
            إضافة عنصر
          </button>
        </div>

        <p
          style={{
            fontSize: "0.8rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          اضغط على البطاقة لعرض التفاصيل والصلاحيات وسجل الجلسات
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

        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              style={{
                padding: "0.45rem 0.85rem",
                borderRadius: "8px",
                fontWeight: "700",
                fontSize: "0.75rem",
                cursor: "pointer",
                border:
                  filter === f.key
                    ? `2px solid ${f.color}`
                    : `2px solid ${C.border}`,
                backgroundColor:
                  filter === f.key ? `${f.color}20` : "transparent",
                color: filter === f.key ? f.color : C.textSecondary,
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <EmptyState text="جارٍ التحميل..." />
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          text={stats.total === 0 ? "لا يوجد عناصر بعد" : "لا توجد نتائج"}
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "0.75rem",
          }}
        >
          {filteredUsers.map((u) => (
            <AgentCard
              key={u.code}
              user={u}
              sessions={sessionsMap[u.code] || []}
              onClick={() => navigate(`/admin/agents/${u.code}`)}
            />
          ))}
        </div>
      )}

      {showAdd && (
        <AddAgentModal
          onClose={() => setShowAdd(false)}
          existingCodes={users.map((u) => u.code)}
          existingEmployeeIds={
            users.map((u) => u.employeeId).filter(Boolean) as string[]
          }
        />
      )}
    </AdminLayout>
  );
}

// ═══════════════════════════════════════════
// بطاقة عنصر — مع معلومات الجلسة
// ═══════════════════════════════════════════

function AgentCard({
  user,
  sessions,
  onClick,
}: {
  user: User;
  sessions: Session[];
  onClick: () => void;
}) {
  const effectiveStatus = getEffectiveStatus(user);
  const isOnline = effectiveStatus === "online";
  const isStale = user.status === "online" && !isOnline;

  const sessionSeconds = getSessionSeconds(user);
  const { hours, minutes, seconds } = secondsToHMS(sessionSeconds);

  // ⚡ آخر جلسة
  const lastSession = sessions[0];
  const lastLogin = lastSession?.loginAt;
  const lastLogout = lastSession?.logoutAt;

  return (
    <button
      onClick={onClick}
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${isOnline ? "rgba(16, 185, 129, 0.4)" : C.border}`,
        borderRadius: "12px",
        padding: "1rem",
        cursor: "pointer",
        textAlign: "right",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        width: "100%",
        transition: "background-color 0.15s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = C.bgCardHover;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = C.bgCard;
      }}
    >
      {/* الرأس */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          marginBottom: "0.75rem",
        }}
      >
        <div
          style={{
            width: "48px",
            height: "48px",
            borderRadius: "12px",
            backgroundColor: isOnline
              ? "rgba(16, 185, 129, 0.15)"
              : "rgba(100, 116, 139, 0.15)",
            border: `2px solid ${
              isOnline
                ? "rgba(16, 185, 129, 0.4)"
                : "rgba(100, 116, 139, 0.4)"
            }`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: isOnline ? C.success : C.textMuted,
            flexShrink: 0,
          }}
        >
          <UserIcon size={24} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <h3
            style={{
              fontSize: "1rem",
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
          </h3>
          <div
            style={{
              display: "flex",
              gap: "0.4rem",
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontSize: "0.6rem",
                fontWeight: "800",
                color: C.gold,
                padding: "0.15rem 0.5rem",
                borderRadius: "999px",
                backgroundColor: "rgba(201, 162, 39, 0.15)",
                border: `1px solid rgba(201, 162, 39, 0.3)`,
              }}
              dir="ltr"
            >
              {user.employeeId || "بدون رمز"}
            </span>
            <span
              style={{
                fontSize: "0.6rem",
                fontWeight: "800",
                color: isOnline ? C.success : C.textMuted,
                padding: "0.15rem 0.5rem",
                borderRadius: "999px",
                backgroundColor: isOnline
                  ? "rgba(16, 185, 129, 0.15)"
                  : "rgba(100, 116, 139, 0.15)",
                border: `1px solid ${
                  isOnline
                    ? "rgba(16, 185, 129, 0.3)"
                    : "rgba(100, 116, 139, 0.3)"
                }`,
              }}
            >
              {isOnline ? "متصل" : isStale ? "متصل سابقاً" : "غير متصل"}
            </span>
          </div>
        </div>

        <ChevronLeft size={20} style={{ color: C.textMuted }} />
      </div>

      {/* الوقت التراكمي */}
      <div
        style={{
          backgroundColor: isOnline
            ? "rgba(16, 185, 129, 0.08)"
            : "rgba(100, 116, 139, 0.08)",
          border: `1px solid ${
            isOnline ? "rgba(16, 185, 129, 0.3)" : "rgba(100, 116, 139, 0.2)"
          }`,
          borderRadius: "10px",
          padding: "0.6rem",
          marginBottom: "0.65rem",
          textAlign: "center",
        }}
      >
        <p
          style={{
            fontSize: "0.65rem",
            color: C.textMuted,
            margin: 0,
            marginBottom: "0.2rem",
            fontWeight: "700",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.25rem",
          }}
        >
          <Clock
            size={12}
            style={{ color: isOnline ? C.success : C.textMuted }}
          />
          الوقت التراكمي
        </p>
        <p
          style={{
            fontSize: "1.35rem",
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

      {/* ⚡ جلسات: آخر دخول/خروج + عدد الجلسات */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: "0.4rem",
          marginBottom: "0.65rem",
        }}
      >
        {/* آخر دخول */}
        <div
          style={{
            backgroundColor: "rgba(16, 185, 129, 0.06)",
            border: "1px solid rgba(16, 185, 129, 0.2)",
            borderRadius: "8px",
            padding: "0.45rem 0.3rem",
            textAlign: "center",
          }}
        >
          <LogIn size={12} style={{ color: C.success }} />
          <p
            style={{
              fontSize: "0.55rem",
              color: C.textMuted,
              margin: "0.15rem 0 0.1rem 0",
              fontWeight: "700",
            }}
          >
            دخول
          </p>
          <p
            style={{
              fontSize: "0.6rem",
              color: C.textPrimary,
              margin: 0,
              fontWeight: "700",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {lastLogin ? getShortTime(lastLogin) : "—"}
          </p>
        </div>

        {/* آخر خروج */}
        <div
          style={{
            backgroundColor: "rgba(220, 38, 38, 0.06)",
            border: "1px solid rgba(220, 38, 38, 0.2)",
            borderRadius: "8px",
            padding: "0.45rem 0.3rem",
            textAlign: "center",
          }}
        >
          <LogOut size={12} style={{ color: C.danger }} />
          <p
            style={{
              fontSize: "0.55rem",
              color: C.textMuted,
              margin: "0.15rem 0 0.1rem 0",
              fontWeight: "700",
            }}
          >
            خروج
          </p>
          <p
            style={{
              fontSize: "0.6rem",
              color: C.textPrimary,
              margin: 0,
              fontWeight: "700",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {lastLogout ? getShortTime(lastLogout) : isOnline ? "نشط" : "—"}
          </p>
        </div>

        {/* عدد الجلسات */}
        <div
          style={{
            backgroundColor: "rgba(201, 162, 39, 0.06)",
            border: "1px solid rgba(201, 162, 39, 0.2)",
            borderRadius: "8px",
            padding: "0.45rem 0.3rem",
            textAlign: "center",
          }}
        >
          <History size={12} style={{ color: C.gold }} />
          <p
            style={{
              fontSize: "0.55rem",
              color: C.textMuted,
              margin: "0.15rem 0 0.1rem 0",
              fontWeight: "700",
            }}
          >
            جلسات
          </p>
          <p
            style={{
              fontSize: "0.75rem",
              color: C.gold,
              margin: 0,
              fontWeight: "800",
            }}
            dir="ltr"
          >
            {sessions.length}
          </p>
        </div>
      </div>

      {/* معلومات إضافية */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.4rem",
          fontSize: "0.75rem",
        }}
      >
        <InfoRow
          icon={<Hash size={14} />}
          label="رمز الدخول"
          value={user.code}
          mono
        />
        <InfoRow
          icon={<Phone size={14} />}
          label="الهاتف"
          value={user.phone}
          mono
        />
        <InfoRow
          icon={<Activity size={14} />}
          label="آخر ظهور"
          value={getTimeAgo(user.lastSeenAt)}
        />
      </div>
    </button>
  );
}

function InfoRow({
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
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.5rem",
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.4rem",
          color: C.textMuted,
          fontWeight: "700",
          fontSize: "0.7rem",
        }}
      >
        <span style={{ color: C.gold }}>{icon}</span>
        {label}
      </span>
      <span
        style={{
          color: C.textPrimary,
          fontWeight: "700",
          fontSize: "0.75rem",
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
      <Users size={48} style={{ color: C.textMuted, marginBottom: "1rem" }} />
      <p style={{ margin: 0 }}>{text}</p>
    </div>
  );
}

// ═══════════════════════════════════════════
// نافذة إضافة عنصر
// ═══════════════════════════════════════════

function AddAgentModal({
  onClose,
  existingCodes,
  existingEmployeeIds,
}: {
  onClose: () => void;
  existingCodes: string[];
  existingEmployeeIds: string[];
}) {
  const [form, setForm] = useState({
    code: "",
    employeeId: "",
    name: "",
    phone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!/^\d{4}$/.test(form.code)) e.code = "الرمز يجب أن يكون 4 أرقام";
    if (existingCodes.includes(form.code))
      e.code = "هذا الرمز مستخدم مسبقاً";
    if (!form.employeeId.trim()) e.employeeId = "رمز العنصر مطلوب";
    if (existingEmployeeIds.includes(form.employeeId.trim()))
      e.employeeId = "رمز العنصر مستخدم مسبقاً";
    if (!form.name.trim()) e.name = "الاسم مطلوب";
    if (!/^\d{11}$/.test(form.phone))
      e.phone = "رقم الموبايل يجب أن يكون 11 رقماً";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const now = Date.now();
      const newUser: User = {
        code: form.code,
        employeeId: form.employeeId.trim(),
        name: form.name.trim(),
        phone: form.phone,
        role: "agent",
        status: "offline",
        lastSeenAt: now,
        accumulatedSeconds: 0,
        active: true,
        createdAt: now,
      };

      await saveUserLocal(newUser);
      const ok = await createUser(newUser);

      if (ok) {
        toast.success(
          `تم إضافة العنصر: ${newUser.name} (${newUser.employeeId})`
        );
        onClose();
      } else {
        toast.error("فشل إضافة العنصر");
      }
    } catch (err) {
      console.error(err);
      toast.error("حدث خطأ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        zIndex: 100,
        direction: "rtl",
        overflowY: "auto",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.gold}`,
          borderRadius: "16px",
          padding: "1.5rem",
          width: "100%",
          maxWidth: "460px",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
          margin: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1.25rem",
          }}
        >
          <h2
            style={{
              fontSize: "1.15rem",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Plus size={22} style={{ color: C.gold }} />
            إضافة عنصر جديد
          </h2>
          <button
            onClick={onClose}
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              backgroundColor: "rgba(220, 38, 38, 0.12)",
              border: "1px solid rgba(220, 38, 38, 0.3)",
              color: C.danger,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            backgroundColor: "rgba(201, 162, 39, 0.08)",
            border: `1px solid ${C.border}`,
            borderRadius: "10px",
            padding: "0.7rem",
            marginBottom: "1rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <BadgeCheck size={16} style={{ color: C.gold }} />
          <p
            style={{
              fontSize: "0.7rem",
              color: C.textSecondary,
              margin: 0,
              fontWeight: "600",
              lineHeight: "1.5",
            }}
          >
            رمز العنصر ثابت لا يتغير، ويُثبّت في كل حالة يسجّلها
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <ModalField
            label="رمز العنصر (EMP-XXX)"
            error={errors.employeeId}
            required
          >
            <input
              type="text"
              value={form.employeeId}
              onChange={(e) =>
                setForm({ ...form, employeeId: e.target.value })
              }
              placeholder="مثال: EMP-001"
              dir="ltr"
              style={modalInputStyle}
            />
          </ModalField>

          <ModalField
            label="رمز الدخول (4 أرقام)"
            error={errors.code}
            required
          >
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={form.code}
              onChange={(e) =>
                setForm({ ...form, code: e.target.value.replace(/\D/g, "") })
              }
              placeholder="0000"
              dir="ltr"
              style={modalInputStyle}
            />
          </ModalField>

          <ModalField label="الاسم الكامل" error={errors.name} required>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="مثال: علي حسين محمد"
              style={modalInputStyle}
            />
          </ModalField>

          <ModalField
            label="رقم الموبايل (11 رقم)"
            error={errors.phone}
            required
          >
            <input
              type="tel"
              inputMode="numeric"
              maxLength={11}
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })
              }
              placeholder="07XXXXXXXXX"
              dir="ltr"
              style={modalInputStyle}
            />
          </ModalField>

          <div
            style={{
              display: "flex",
              gap: "0.65rem",
              marginTop: "0.5rem",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: "0.85rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.9rem",
                border: `2px solid ${C.border}`,
                backgroundColor: C.bgSecondary,
                color: C.textSecondary,
                cursor: "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                flex: 2,
                padding: "0.85rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.95rem",
                border: "none",
                background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
                color: "#0A1420",
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.6 : 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              {submitting ? (
                <span>جارٍ الحفظ...</span>
              ) : (
                <>
                  <Save size={18} />
                  <span>حفظ العنصر</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalField({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        style={{
          display: "block",
          fontSize: "0.8rem",
          fontWeight: "700",
          color: C.textSecondary,
          marginBottom: "0.4rem",
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        }}
      >
        {label}
        {required && <span style={{ color: C.danger }}> *</span>}
      </label>
      {children}
      {error && (
        <p
          style={{
            fontSize: "0.72rem",
            color: C.danger,
            margin: "0.25rem 0 0 0",
            fontWeight: "700",
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

const modalInputStyle: React.CSSProperties = {
  width: "100%",
  backgroundColor: "var(--bg-input)",
  border: "2px solid var(--border)",
  borderRadius: "10px",
  padding: "0.75rem",
  color: "var(--text-primary)",
  fontSize: "0.95rem",
  fontWeight: "700",
  outline: "none",
  boxSizing: "border-box",
  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
};

function getSessionSeconds(user: User): number {
  const accumulated = user.accumulatedSeconds || 0;

  if (user.status !== "online" || !user.currentSessionStart) {
    return accumulated;
  }

  const now = Date.now();
  const lastSeen = user.lastSeenAt || 0;

  if (now - lastSeen > ONLINE_TIMEOUT_MS) {
    return accumulated;
  }

  const current = Math.floor((now - user.currentSessionStart) / 1000);
  return accumulated + current;
}

function secondsToHMS(totalSeconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds };
}

function getShortTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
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