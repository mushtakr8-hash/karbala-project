import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AgentLayout from "../../components/agent/AgentLayout";
import { getAllCasesLocal } from "../../offline/db";
import { subscribeToCases } from "../../services/firestore";
import type { Case } from "../../types";
import {
  Search as SearchIcon,
  X,
  AlertCircle,
  CheckCircle2,
  MapPin,
  User,
  Calendar,
  Clock,
  ChevronLeft,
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

type FilterType = "all" | "lost" | "found" | "delivered";

export default function Search() {
  const navigate = useNavigate();

  const [cases, setCases] = useState<Case[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [loading, setLoading] = useState(true);

  // تحميل الحالات محلياً + الاستماع للتحديثات
  useEffect(() => {
    const loadLocal = async () => {
      try {
        const local = await getAllCasesLocal();
        if (local.length > 0) {
          setCases(local);
          setLoading(false);
        }
      } catch (err) {
        console.error("Local load error:", err);
      }
    };

    loadLocal();

    // الاستماع للتحديثات من Firebase
    const unsubscribe = subscribeToCases((remoteCases) => {
      setCases(remoteCases);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // الفلترة والبحث
  const filteredCases = useMemo(() => {
    let result = cases;

    // فلترة حسب النوع/الحالة
    if (filter === "lost") {
      result = result.filter((c) => c.type === "lost" && c.status !== "delivered");
    } else if (filter === "found") {
      result = result.filter((c) => c.type === "found" && c.status !== "delivered");
    } else if (filter === "delivered") {
      result = result.filter((c) => c.status === "delivered");
    }

    // البحث بالاسم أو رقم الحالة أو العمر
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(
        (c) =>
          (c.fullName || "").toLowerCase().includes(q) ||
          c.caseNumber.toLowerCase().includes(q) ||
          String(c.age).includes(q) ||
          (c.province || "").toLowerCase().includes(q) ||
          String(c.currentPillar).includes(q)
      );
    }
    // ترتيب: الأحدث أولاً
    return result.sort((a, b) => b.reportedAt - a.reportedAt);
  }, [cases, query, filter]);

  const stats = useMemo(() => {
    return {
      total: cases.length,
      lost: cases.filter((c) => c.type === "lost" && c.status !== "delivered").length,
      found: cases.filter((c) => c.type === "found" && c.status !== "delivered").length,
      delivered: cases.filter((c) => c.status === "delivered").length,
    };
  }, [cases]);

  const filters: { key: FilterType; label: string; color: string }[] = [
    { key: "all", label: `الكل (${stats.total})`, color: C.gold },
    { key: "lost", label: `فقدان (${stats.lost})`, color: C.danger },
    { key: "found", label: `عثور (${stats.found})`, color: C.success },
    { key: "delivered", label: `تم التسليم (${stats.delivered})`, color: C.info },
  ];

  return (
    <AgentLayout showBack>
      {/* العنوان */}
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.border}`,
          borderRadius: "12px",
          padding: "1rem",
          marginBottom: "1rem",
        }}
      >
        <h2
          style={{
            fontSize: "1.15rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.85rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <SearchIcon size={22} style={{ color: C.gold }} />
          البحث في الحالات
        </h2>

        {/* حقل البحث */}
        <div style={{ position: "relative" }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم، رقم الحالة، العمر، المحافظة، أو العمود..."
            style={{
              width: "100%",
              backgroundColor: C.bgInput,
              border: `2px solid ${C.border}`,
              borderRadius: "10px",
              padding: "0.85rem 2.5rem 0.85rem 0.85rem",
              color: C.textPrimary,
              fontSize: "0.95rem",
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
                display: "flex",
                alignItems: "center",
              }}
              aria-label="مسح"
            >
              <X size={18} />
            </button>
          ) : (
            <SearchIcon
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

        {/* الفلاتر */}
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

      {/* النتائج */}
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
          <SearchIcon size={40} style={{ color: C.textMuted, marginBottom: "0.5rem" }} />
          <p style={{ margin: 0, fontSize: "0.9rem", fontWeight: "700" }}>
            {query ? "لا توجد نتائج مطابقة" : "لا توجد حالات مسجلة"}
          </p>
          {query && (
            <p style={{ margin: "0.5rem 0 0 0", fontSize: "0.78rem" }}>
              جرب البحث بكلمات مختلفة
            </p>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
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
    </AgentLayout>
  );
}

// ═══════════════════════════════════════════
// بطاقة حالة
// ═══════════════════════════════════════════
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
  const typeIcon = isDelivered ? CheckCircle2 : isLost ? AlertCircle : CheckCircle2;

  const TypeIcon = typeIcon;

  const date = new Date(caseData.reportedAt);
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
      {/* أيقونة النوع */}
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

      {/* المحتوى */}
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

        {/* تفاصيل */}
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
          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <User size={12} />
            {caseData.age} سنة
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <MapPin size={12} />
            عمود {caseData.currentPillar}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <Clock size={12} />
            {timeAgo}
          </span>
        </div>

        {/* رقم الحالة */}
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

      {/* سهم */}
      <ChevronLeft
        size={18}
        style={{ color: C.textMuted, flexShrink: 0 }}
      />
    </button>
  );
}

// ═══════════════════════════════════════════
// دالة حساب الوقت النسبي
// ═══════════════════════════════════════════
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