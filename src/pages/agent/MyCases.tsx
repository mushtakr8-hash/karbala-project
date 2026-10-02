import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import AgentLayout from "../../components/agent/AgentLayout";
import { getAllCasesLocal } from "../../offline/db";
import { subscribeToCases } from "../../services/firestore";
import type { Case } from "../../types";
import {
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  MapPin,
  User,
  Clock,
  ChevronLeft,
  RefreshCw,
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
};

type FilterType = "all" | "lost" | "found" | "delivered";

export default function MyCases() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [allCases, setAllCases] = useState<Case[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLocal = useCallback(async () => {
    try {
      const local = await getAllCasesLocal();
      setAllCases(local);
      setLoading(false);
    } catch (err) {
      console.error("Local load error:", err);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocal();
  }, [loadLocal]);

  useEffect(() => {
    const unsubscribe = subscribeToCases((remoteCases) => {
      setAllCases(remoteCases);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadLocal();
    setTimeout(() => setRefreshing(false), 500);
  };

  const myCases = useMemo(() => {
    if (!user) return [];
    return allCases
      .filter((c) => c.reportedBy === user.code)
      .sort((a, b) => b.reportedAt - a.reportedAt);
  }, [allCases, user]);

  const filteredCases = useMemo(() => {
    if (filter === "all") return myCases;
    if (filter === "lost")
      return myCases.filter(
        (c) => c.type === "lost" && c.status !== "delivered"
      );
    if (filter === "found")
      return myCases.filter(
        (c) => c.type === "found" && c.status !== "delivered"
      );
    if (filter === "delivered")
      return myCases.filter((c) => c.status === "delivered");
    return myCases;
  }, [myCases, filter]);

  const stats = useMemo(() => {
    return {
      total: myCases.length,
      lost: myCases.filter((c) => c.type === "lost" && c.status !== "delivered")
        .length,
      found: myCases.filter(
        (c) => c.type === "found" && c.status !== "delivered"
      ).length,
      delivered: myCases.filter((c) => c.status === "delivered").length,
    };
  }, [myCases]);

  const filters: { key: FilterType; label: string; color: string }[] = [
    { key: "all", label: `الكل (${stats.total})`, color: C.gold },
    { key: "lost", label: `فقدان (${stats.lost})`, color: C.danger },
    { key: "found", label: `عثور (${stats.found})`, color: C.success },
    { key: "delivered", label: `تسليم (${stats.delivered})`, color: C.info },
  ];

  return (
    <AgentLayout showBack>
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.border}`,
          borderRadius: "12px",
          padding: "1rem",
          marginBottom: "1rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "0.35rem",
            gap: "0.5rem",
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
            }}
          >
            <ClipboardList size={22} style={{ color: C.gold }} />
            بلاغاتي
          </h2>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "8px",
              backgroundColor: "rgba(201, 162, 39, 0.15)",
              border: `2px solid ${C.border}`,
              color: C.gold,
              cursor: refreshing ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: refreshing ? 0.6 : 1,
            }}
            aria-label="تحديث"
            title="تحديث"
          >
            <RefreshCw
              size={18}
              style={{
                animation: refreshing ? "spin 1s linear infinite" : "none",
              }}
            />
          </button>
        </div>

        <p
          style={{
            fontSize: "0.75rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          الحالات التي سجلتها: {user?.name}
        </p>

        <div
          style={{
            display: "flex",
            gap: "0.4rem",
            marginTop: "0.85rem",
            flexWrap: "wrap",
          }}
        >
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
        <div
          style={{
            textAlign: "center",
            padding: "2rem",
            color: C.textMuted,
            fontSize: "0.9rem",
          }}
        >
          جارٍ التحميل...
        </div>
      ) : filteredCases.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "2rem 1rem",
            color: C.textMuted,
            backgroundColor: C.bgCard,
            border: `2px dashed ${C.border}`,
            borderRadius: "12px",
          }}
        >
          <ClipboardList
            size={40}
            style={{ color: C.textMuted, marginBottom: "0.5rem" }}
          />
          <p style={{ margin: 0, fontSize: "0.9rem", fontWeight: "700" }}>
            {myCases.length === 0
              ? "لا توجد بلاغات بعد"
              : "لا توجد نتائج في هذا التصنيف"}
          </p>
          {myCases.length === 0 && (
            <button
              onClick={() => navigate("/agent/report")}
              style={{
                marginTop: "1rem",
                padding: "0.7rem 1.5rem",
                borderRadius: "10px",
                border: "none",
                background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
                color: "#0A1420",
                fontWeight: "800",
                fontSize: "0.85rem",
                cursor: "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              + تسجيل حالة جديدة
            </button>
          )}
        </div>
      ) : (
        <div
          style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              color: C.textMuted,
              margin: "0 0 0.25rem 0",
              fontWeight: "600",
            }}
          >
            عدد النتائج: {filteredCases.length}
          </p>

          {filteredCases.map((c) => (
            <CaseCard
              key={c.id}
              caseData={c}
              onClick={() => navigate(`/agent/case/${c.id}`)}
            />
          ))}
        </div>
      )}

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </AgentLayout>
  );
}

function CaseCard({
  caseData,
  onClick,
}: {
  caseData: Case;
  onClick: () => void;
}) {
  const isLost = caseData.type === "lost";
  const isDelivered = caseData.status === "delivered";

  const typeColor = isDelivered ? C.info : isLost ? C.danger : C.success;
  const typeLabel = isDelivered ? "تم التسليم" : isLost ? "فقدان" : "عثور";
  const TypeIcon = isDelivered
    ? CheckCircle2
    : isLost
    ? AlertCircle
    : CheckCircle2;

  const timeAgo = getTimeAgo(caseData.reportedAt);

  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.85rem",
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "12px",
        padding: "0.85rem 1rem",
        cursor: "pointer",
        textAlign: "right",
        width: "100%",
        transition: "background-color 0.15s",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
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
          width: "42px",
          height: "42px",
          borderRadius: "10px",
          backgroundColor: `${typeColor}20`,
          border: `2px solid ${typeColor}60`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: typeColor,
          flexShrink: 0,
        }}
      >
        <TypeIcon size={20} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.25rem",
          }}
        >
          <h3
            style={{
              fontSize: "0.95rem",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {caseData.fullName}
          </h3>
          <span
            style={{
              fontSize: "0.65rem",
              fontWeight: "800",
              color: typeColor,
              padding: "0.15rem 0.5rem",
              borderRadius: "999px",
              backgroundColor: `${typeColor}20`,
              border: `1px solid ${typeColor}40`,
              flexShrink: 0,
            }}
          >
            {typeLabel}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.65rem",
            fontSize: "0.7rem",
            color: C.textMuted,
            fontWeight: "600",
          }}
        >
          <span
            style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}
          >
            <User size={12} />
            {caseData.age} سنة
          </span>
          <span
            style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}
          >
            <MapPin size={12} />
            عمود {caseData.currentPillar}
          </span>
          <span
            style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}
          >
            <Clock size={12} />
            {timeAgo}
          </span>
        </div>

        <p
          style={{
            fontSize: "0.68rem",
            color: C.gold,
            margin: "0.3rem 0 0 0",
            fontWeight: "800",
            letterSpacing: "0.05em",
          }}
          dir="ltr"
        >
          {caseData.caseNumber}
        </p>
      </div>

      <ChevronLeft size={18} style={{ color: C.textMuted, flexShrink: 0 }} />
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