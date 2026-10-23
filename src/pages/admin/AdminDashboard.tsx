import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { subscribeToCases, subscribeToUsers } from "../../services/firestore";
import { getAllCasesLocal } from "../../offline/db";
import type { Case, User, BelongingType } from "../../types";
import {
  Users,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Clock,
  TrendingUp,
  User as UserIcon,
  ChevronLeft,
  Activity,
  ShieldAlert,
  Package,
  Smartphone,
  Briefcase,
  CreditCard,
  Wallet,
  Key,
  Glasses,
  Watch,
  FileCheck,
  Shirt,
  Box,
} from "lucide-react";

const C = {
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
  gold: "var(--gold)",
  goldLight: "var(--gold-light)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  success: "var(--success)",
  danger: "var(--danger)",
  info: "var(--info)",
  warning: "var(--warning)",
};

// ⚡ وقت المهلة للمتصل (دقيقتان)
const ONLINE_TIMEOUT_MS = 2 * 60 * 1000;

const BELONGING_LABELS: Record<BelongingType, string> = {
  mobile: "موبايل",
  bag: "حقيبة",
  id_card: "هوية",
  wallet: "محفظة",
  keys: "مفاتيح",
  glasses: "نظارة",
  watch: "ساعة",
  documents: "وثائق",
  clothes: "ملابس",
  other: "أخرى",
};

function BelongingIcon({
  type,
  size = 20,
}: {
  type?: BelongingType;
  size?: number;
}) {
  switch (type) {
    case "mobile":
      return <Smartphone size={size} />;
    case "bag":
      return <Briefcase size={size} />;
    case "id_card":
      return <CreditCard size={size} />;
    case "wallet":
      return <Wallet size={size} />;
    case "keys":
      return <Key size={size} />;
    case "glasses":
      return <Glasses size={size} />;
    case "watch":
      return <Watch size={size} />;
    case "documents":
      return <FileCheck size={size} />;
    case "clothes":
      return <Shirt size={size} />;
    default:
      return <Box size={size} />;
  }
}

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [cases, setCases] = useState<Case[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);

  // ⚡ نبضة كل ثانية — لتحديث العدّاد الحي
  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const loadLocal = async () => {
      try {
        const local = await getAllCasesLocal();
        if (local.length > 0) setCases(local);
      } catch (err) {
        console.error(err);
      }
    };
    loadLocal();

    const unsubCases = subscribeToCases((remote) => {
      setCases(remote);
      setLoading(false);
    });

    const unsubUsers = subscribeToUsers((remote) => {
      setUsers(remote);
    });

    return () => {
      unsubCases();
      unsubUsers();
    };
  }, []);

  // ⚡ دالة: هل العنصر متصل الآن فعلاً؟
  const isAgentOnline = (user: User): boolean => {
    if (user.role !== "agent") return false;
    if (user.status !== "online") return false;
    if (!user.lastSeenAt) return false;
    return Date.now() - user.lastSeenAt < ONLINE_TIMEOUT_MS;
  };

  // ⚡ دالة: حساب الوقت الحي
  const getLiveSeconds = (user: User): number => {
    const accumulated = user.accumulatedSeconds || 0;

    if (!isAgentOnline(user) || !user.currentSessionStart) {
      return accumulated;
    }

    const current = Math.floor((Date.now() - user.currentSessionStart) / 1000);
    return accumulated + current;
  };

  const stats = useMemo(() => {
    const deliveredCases = cases.filter((c) => {
      const status = String(c.status || "").toLowerCase();
      return (
        status === "delivered" ||
        status === "delivred" ||
        (c.delivery !== undefined && c.delivery !== null)
      );
    });

    const activeCases = cases.filter(
      (c) => !deliveredCases.some((d) => d.id === c.id)
    );

    const belongingCases = activeCases.filter(
      (c) => c.category === "belonging"
    );
    const personCases = activeCases.filter((c) => c.category === "person");

    // ⚡ نقاط حقيقية: نشط خلال آخر دقيقتين
    const onlineAgents = users.filter((u) => isAgentOnline(u));
    const allAgents = users.filter((u) => u.role === "agent");

    return {
      totalCases: cases.length,
      belongingActive: belongingCases.length,
      personActive: personCases.length,
      lostActive: activeCases.filter((c) => c.type === "lost").length,
      foundActive: activeCases.filter((c) => c.type === "found").length,
      delivered: deliveredCases.length,
      urgent: activeCases.filter((c) => c.priority === "urgent").length,
      totalAgents: allAgents.length,
      onlineAgents: onlineAgents.length,
      offlineAgents: allAgents.length - onlineAgents.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases, users]);

  const recentCases = useMemo(() => {
    return [...cases].sort((a, b) => b.reportedAt - a.reportedAt).slice(0, 5);
  }, [cases]);

  const recentBelongings = useMemo(() => {
    return cases
      .filter((c) => c.category === "belonging")
      .sort((a, b) => b.reportedAt - a.reportedAt)
      .slice(0, 5);
  }, [cases]);

  const recentAgents = useMemo(() => {
    return users
      .filter((u) => u.role === "agent")
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .slice(0, 5);
  }, [users]);

  return (
    <AdminLayout>
      <div style={{ marginBottom: "1.25rem" }}>
        <h1
          style={{
            fontSize: "clamp(1.4rem, 2.2vw, 2rem)",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.25rem",
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
          }}
        >
          <TrendingUp size={30} style={{ color: C.gold }} />
          الإحصائيات العامة
        </h1>
        <p
          style={{
            fontSize: "0.85rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          نظرة سريعة — اضغط على أي بطاقة لعرض التفاصيل
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
          marginBottom: "1.25rem",
        }}
      >
        <StatCard
          icon={<ClipboardList size={28} />}
          label="إجمالي الحالات"
          value={stats.totalCases}
          color={C.gold}
          onClick={() => navigate("/admin/cases?filter=all")}
        />
        <StatCard
          icon={<UserIcon size={28} />}
          label="حالات الأشخاص"
          value={stats.personActive}
          color={C.warning}
          onClick={() => navigate("/admin/cases?filter=person")}
        />
        <StatCard
          icon={<Package size={28} />}
          label="حالات المفقودات"
          value={stats.belongingActive}
          color={C.info}
          onClick={() => navigate("/admin/cases?filter=belonging")}
        />
        <StatCard
          icon={<CheckCircle2 size={28} />}
          label="الحالات المسلمة"
          value={stats.delivered}
          color={C.info}
          onClick={() => navigate("/admin/cases?filter=delivered")}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
          marginBottom: "1.25rem",
        }}
      >
        <StatCard
          icon={<AlertCircle size={28} />}
          label="حالات الفقدان"
          value={stats.lostActive}
          color={C.danger}
          onClick={() => navigate("/admin/cases?filter=lost")}
        />
        <StatCard
          icon={<CheckCircle2 size={28} />}
          label="حالات العثور"
          value={stats.foundActive}
          color={C.success}
          onClick={() => navigate("/admin/cases?filter=found")}
        />
        <StatCard
          icon={<AlertCircle size={28} />}
          label="حالات عاجلة"
          value={stats.urgent}
          color={C.warning}
          onClick={() => navigate("/admin/cases?filter=urgent")}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
          marginBottom: "1.25rem",
        }}
      >
        <StatCard
          icon={<Users size={28} />}
          label="إجمالي العناصر"
          value={stats.totalAgents}
          color={C.gold}
          onClick={() => navigate("/admin/agents")}
        />
        <StatCard
          icon={<Activity size={28} />}
          label="متصل الآن"
          value={stats.onlineAgents}
          color={C.success}
          onClick={() => navigate("/admin/agents?filter=online")}
        />
        <StatCard
          icon={<ShieldAlert size={28} />}
          label="غير متصل"
          value={stats.offlineAgents}
          color={C.textMuted}
          onClick={() => navigate("/admin/agents?filter=offline")}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "1rem",
        }}
      >
        <SectionCard
          title="آخر الحالات"
          icon={<ClipboardList size={20} />}
          onMore={() => navigate("/admin/cases?filter=all")}
        >
          {loading ? (
            <EmptyState text="جارٍ التحميل..." />
          ) : recentCases.length === 0 ? (
            <EmptyState text="لا توجد حالات بعد" />
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
            >
              {recentCases.map((c) => (
                <RecentCaseRow
                  key={c.id}
                  caseData={c}
                  onClick={() => navigate(`/admin/cases/${c.id}`)}
                />
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="آخر المفقودات"
          icon={<Package size={20} />}
          onMore={() => navigate("/admin/cases?filter=belonging")}
        >
          {loading ? (
            <EmptyState text="جارٍ التحميل..." />
          ) : recentBelongings.length === 0 ? (
            <EmptyState text="لا توجد مفقودات بعد" />
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
            >
              {recentBelongings.map((c) => (
                <RecentCaseRow
                  key={c.id}
                  caseData={c}
                  onClick={() => navigate(`/admin/cases/${c.id}`)}
                />
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="آخر العناصر"
          icon={<Users size={20} />}
          onMore={() => navigate("/admin/agents")}
        >
          {recentAgents.length === 0 ? (
            <EmptyState text="لا يوجد عناصر بعد" />
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
            >
              {recentAgents.map((u) => (
                <RecentAgentRow
                  key={u.code}
                  user={u}
                  liveSeconds={getLiveSeconds(u)}
                  isOnline={isAgentOnline(u)}
                  onClick={() => navigate(`/admin/agents/${u.code}`)}
                />
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </AdminLayout>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "14px",
        padding: "1.15rem 1rem",
        textAlign: "right",
        cursor: onClick ? "pointer" : "default",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        transition: "background-color 0.15s",
        width: "100%",
        minHeight: "150px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
      onMouseEnter={(e) => {
        if (onClick) e.currentTarget.style.backgroundColor = C.bgCardHover;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = C.bgCard;
      }}
    >
      <div
        style={{
          width: "48px",
          height: "48px",
          borderRadius: "12px",
          backgroundColor: `${color}20`,
          border: `2px solid ${color}40`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: color,
          marginBottom: "0.65rem",
        }}
      >
        {icon}
      </div>

      <div>
        <p
          style={{
            fontSize: "1rem",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.4rem",
            fontWeight: "800",
            lineHeight: "1.3",
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "2rem",
            fontWeight: "800",
            color: color,
            margin: 0,
            lineHeight: "1",
          }}
          dir="ltr"
        >
          {value}
        </p>
      </div>
    </button>
  );
}

function SectionCard({
  title,
  icon,
  onMore,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  onMore?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "12px",
        padding: "1rem",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "0.85rem",
          gap: "0.5rem",
        }}
      >
        <h3
          style={{
            fontSize: "0.95rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span style={{ color: C.gold }}>{icon}</span>
          {title}
        </h3>
        {onMore && (
          <button
            onClick={onMore}
            style={{
              background: "none",
              border: "none",
              color: C.gold,
              cursor: "pointer",
              fontSize: "0.72rem",
              fontWeight: "700",
              display: "flex",
              alignItems: "center",
              gap: "0.2rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            عرض الكل
            <ChevronLeft size={12} />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "1.5rem 0.5rem",
        color: C.textMuted,
        fontSize: "0.8rem",
        fontWeight: "600",
      }}
    >
      {text}
    </div>
  );
}

function RecentCaseRow({
  caseData,
  onClick,
}: {
  caseData: Case;
  onClick: () => void;
}) {
  const isLost = caseData.type === "lost";
  const isDelivered = caseData.status === "delivered";
  const isBelonging = caseData.category === "belonging";

  const typeColor = isDelivered ? C.info : isLost ? C.danger : C.success;

  const primaryTitle = isBelonging
    ? BELONGING_LABELS[caseData.belongingType || "other"]
    : caseData.fullName || "بدون اسم";

  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.6rem",
        padding: "0.5rem",
        borderRadius: "8px",
        backgroundColor: isBelonging
          ? "rgba(59, 130, 246, 0.05)"
          : "rgba(201, 162, 39, 0.05)",
        border: `1px solid ${isBelonging ? C.info + "40" : C.border}`,
        cursor: "pointer",
        width: "100%",
        textAlign: "right",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
    >
      <div
        style={{
          width: "34px",
          height: "34px",
          borderRadius: "8px",
          backgroundColor: isBelonging
            ? "rgba(59, 130, 246, 0.15)"
            : `${typeColor}20`,
          border: isBelonging
            ? "1px solid rgba(59, 130, 246, 0.4)"
            : `1px solid ${typeColor}40`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: isBelonging ? C.info : typeColor,
          flexShrink: 0,
        }}
      >
        {isBelonging ? (
          <BelongingIcon type={caseData.belongingType} size={16} />
        ) : (
          <UserIcon size={16} />
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontSize: "0.82rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.15rem",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {primaryTitle}
        </p>
        <div
          style={{
            display: "flex",
            gap: "0.6rem",
            fontSize: "0.65rem",
            color: C.textMuted,
            fontWeight: "600",
          }}
        >
          {caseData.currentPillar && (
            <span
              style={{ display: "flex", alignItems: "center", gap: "0.15rem" }}
            >
              <MapPin size={10} />
              <span
                style={{
                  maxWidth: "120px",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {caseData.currentPillar}
              </span>
            </span>
          )}
          <span
            style={{ display: "flex", alignItems: "center", gap: "0.15rem" }}
          >
            <Clock size={10} />
            {getTimeAgo(caseData.reportedAt)}
          </span>
        </div>
      </div>
      <span
        style={{ fontSize: "0.6rem", fontWeight: "800", color: C.gold }}
        dir="ltr"
      >
        {caseData.caseNumber}
      </span>
    </button>
  );
}

function RecentAgentRow({
  user,
  onClick,
  liveSeconds,
  isOnline,
}: {
  user: User;
  onClick: () => void;
  liveSeconds: number;
  isOnline: boolean;
}) {
  const { hours, minutes, seconds } = secondsToHMS(liveSeconds);

  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.6rem",
        padding: "0.5rem",
        borderRadius: "8px",
        backgroundColor: isOnline
          ? "rgba(16, 185, 129, 0.08)"
          : "rgba(201, 162, 39, 0.05)",
        border: isOnline
          ? "1px solid rgba(16, 185, 129, 0.4)"
          : `1px solid ${C.border}`,
        cursor: "pointer",
        width: "100%",
        textAlign: "right",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
    >
      <div
        style={{
          width: "32px",
          height: "32px",
          borderRadius: "8px",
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
        }}
      >
        <UserIcon size={16} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontSize: "0.82rem",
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
        <p
          style={{
            fontSize: "0.65rem",
            color: isOnline ? C.success : C.textMuted,
            margin: 0,
            fontWeight: "800",
            fontFamily: "monospace",
            direction: "ltr",
          }}
        >
          ⏱️ {String(hours).padStart(2, "0")}:
          {String(minutes).padStart(2, "0")}:
          {String(seconds).padStart(2, "0")}
        </p>
      </div>
      <span
        style={{
          fontSize: "0.62rem",
          fontWeight: "800",
          color: isOnline ? C.success : C.textMuted,
          padding: "0.15rem 0.5rem",
          borderRadius: "999px",
          backgroundColor: isOnline
            ? "rgba(16, 185, 129, 0.2)"
            : "rgba(100, 116, 139, 0.15)",
          border: `1px solid ${
            isOnline ? "rgba(16, 185, 129, 0.5)" : "rgba(100, 116, 139, 0.3)"
          }`,
          flexShrink: 0,
        }}
      >
        {isOnline ? "🟢 متصل" : "⚪ غير متصل"}
      </span>
    </button>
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