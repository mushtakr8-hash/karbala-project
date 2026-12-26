import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AgentLayout from "../../components/agent/AgentLayout";
import { subscribeToCases, subscribeToUsers } from "../../services/firestore";
import { saveCasesLocal } from "../../offline/db";
import type { Case, User, BelongingType } from "../../types";
import {
  BookOpen,
  Search,
  X,
  AlertCircle,
  CheckCircle2,
  MapPin,
  User as UserIcon,
  Clock,
  ChevronLeft,
  Hash,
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
import ImageViewer from "../../components/common/ImageViewer";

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

type FilterType =
  | "all"
  | "person"
  | "belonging"
  | "lost"
  | "found"
  | "delivered"
  | "urgent";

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

export default function AllCasesLog() {
    const [viewerImage, setViewerImage] = useState<string | null>(null);
  const navigate = useNavigate();

  const [cases, setCases] = useState<Case[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");

  useEffect(() => {
    const unsubCases = subscribeToCases(async (remote) => {
      setCases(remote);
      setLoading(false);
      try {
        await saveCasesLocal(remote);
      } catch (err) {
        console.warn("Local save error:", err);
      }
    });

    const unsubUsers = subscribeToUsers((remote) => {
      setUsers(remote);
    });

    return () => {
      unsubCases();
      unsubUsers();
    };
  }, []);

  const filteredCases = useMemo(() => {
    let result = cases;

    if (filter === "person") {
      result = result.filter((c) => c.category === "person");
    } else if (filter === "belonging") {
      result = result.filter((c) => c.category === "belonging");
    } else if (filter === "lost") {
      result = result.filter(
        (c) => c.type === "lost" && c.status !== "delivered"
      );
    } else if (filter === "found") {
      result = result.filter(
        (c) => c.type === "found" && c.status !== "delivered"
      );
    } else if (filter === "delivered") {
      result = result.filter((c) => c.status === "delivered");
    } else if (filter === "urgent") {
      result = result.filter(
        (c) => c.priority === "urgent" && c.status !== "delivered"
      );
    }

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(
        (c) =>
          (c.fullName || "").toLowerCase().includes(q) ||
          (c.ownerName || "").toLowerCase().includes(q) ||
          c.caseNumber.toLowerCase().includes(q) ||
          (c.province || "").toLowerCase().includes(q) ||
          String(c.currentPillar || "").toLowerCase().includes(q)
      );
    }

    return result.sort((a, b) => b.reportedAt - a.reportedAt);
  }, [cases, query, filter]);

  const stats = useMemo(() => {
    const active = cases.filter((c) => c.status !== "delivered");
    return {
      total: cases.length,
      person: cases.filter((c) => c.category === "person").length,
      belonging: cases.filter((c) => c.category === "belonging").length,
      lost: active.filter((c) => c.type === "lost").length,
      found: active.filter((c) => c.type === "found").length,
      delivered: cases.filter((c) => c.status === "delivered").length,
      urgent: active.filter((c) => c.priority === "urgent").length,
    };
  }, [cases]);

  const filters: { key: FilterType; label: string; color: string }[] = [
    { key: "all", label: `الكل (${stats.total})`, color: C.gold },
    { key: "person", label: `أشخاص (${stats.person})`, color: C.warning },
    { key: "belonging", label: `مفقودات (${stats.belonging})`, color: C.info },
    { key: "lost", label: `فقدان (${stats.lost})`, color: C.danger },
    { key: "found", label: `عثور (${stats.found})`, color: C.success },
    { key: "delivered", label: `تسليم (${stats.delivered})`, color: C.info },
    { key: "urgent", label: `عاجل (${stats.urgent})`, color: C.warning },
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
        <h2
          style={{
            fontSize: "1.15rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.35rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <BookOpen size={22} style={{ color: C.gold }} />
          سجل الحالات
        </h2>
        <p
          style={{
            fontSize: "0.75rem",
            color: C.textMuted,
            margin: 0,
            marginBottom: "0.85rem",
            fontWeight: "600",
          }}
        >
          كل الحالات المسجلة في المفرزة
        </p>

        {/* البحث */}
        <div style={{ position: "relative", marginBottom: "0.75rem" }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم، رقم الحالة، السكن، أو المكان..."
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

        {/* الفلاتر */}
        <div
          style={{
            display: "flex",
            gap: "0.4rem",
            flexWrap: "wrap",
          }}
        >
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              style={{
                padding: "0.45rem 0.75rem",
                borderRadius: "8px",
                fontWeight: "700",
                fontSize: "0.72rem",
                cursor: "pointer",
                border:
                  filter === f.key
                    ? `2px solid ${f.color}`
                    : `2px solid ${C.border}`,
                backgroundColor:
                  filter === f.key ? `${f.color}20` : "transparent",
                color: filter === f.key ? f.color : C.textSecondary,
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                whiteSpace: "nowrap",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <EmptyState text="جارٍ التحميل..." />
      ) : filteredCases.length === 0 ? (
        <EmptyState
          text={stats.total === 0 ? "لا توجد حالات بعد" : "لا توجد نتائج"}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          <p
            style={{
              fontSize: "0.72rem",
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
              reporterName={
                users.find((u) => u.code === c.reportedBy)?.name ||
                c.reportedByName
              }
              onClick={() => navigate(`/agent/case/${c.id}`)}
                  onViewImage={(img) => setViewerImage(img)}
            />
          ))}
        </div>
      )}
            <ImageViewer
        isOpen={!!viewerImage}
        imageUrl={viewerImage}
        onClose={() => setViewerImage(null)}
      />
    </AgentLayout>
  );
}

// ═══════════════════════════════════════════
// بطاقة الحالة (مع الصورة)
// ═══════════════════════════════════════════

function CaseCard({
  caseData,
  reporterName,
  onClick,
  onViewImage,
}: {
  caseData: Case;
  reporterName: string;
  onClick: () => void;
  onViewImage: (url: string) => void;
}) {
  const isLost = caseData.type === "lost";
  const isDelivered = caseData.status === "delivered";
  const isBelonging = caseData.category === "belonging";

  const typeColor = isDelivered ? C.info : isLost ? C.danger : C.success;
  const typeLabel = isDelivered ? "تم التسليم" : isLost ? "فقدان" : "عثور";
  const TypeIcon = isDelivered
    ? CheckCircle2
    : isLost
    ? AlertCircle
    : CheckCircle2;

  const primaryTitle = isBelonging
    ? BELONGING_LABELS[caseData.belongingType || "other"]
    : caseData.fullName || "بدون اسم";

  const secondaryLine = isBelonging
    ? caseData.ownerName
      ? `صاحب الشيء: ${caseData.ownerName}`
      : "بدون اسم مالك"
    : caseData.province || "";

  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.75rem",
        backgroundColor: C.bgCard,
        border: `2px solid ${isBelonging ? `${C.info}40` : C.border}`,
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
      {/* ⚡ الصورة إذا موجودة، أو الأيقونة */}
             {caseData.photoDataUrl ? (
          <img
            src={caseData.photoDataUrl}
            alt="صورة"
            onClick={(e) => {
              e.stopPropagation();
              onViewImage(caseData.photoDataUrl!);
            }}
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              objectFit: "cover",
              cursor: "zoom-in",
              border: `2px solid ${isBelonging ? C.info : typeColor}60`,
              flexShrink: 0,
            }}
          />
        ) : (
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "10px",
            backgroundColor: isBelonging
              ? "rgba(59, 130, 246, 0.15)"
              : `${typeColor}20`,
            border: isBelonging
              ? `2px solid rgba(59, 130, 246, 0.5)`
              : `2px solid ${typeColor}60`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: isBelonging ? C.info : typeColor,
            flexShrink: 0,
          }}
        >
          {isBelonging ? (
            <BelongingIcon type={caseData.belongingType} size={20} />
          ) : (
            <TypeIcon size={20} />
          )}
        </div>
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        <h3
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
          {primaryTitle}
        </h3>

        {secondaryLine && (
          <p
            style={{
              fontSize: "0.68rem",
              color: C.textMuted,
              margin: 0,
              marginBottom: "0.3rem",
              fontWeight: "600",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {secondaryLine}
          </p>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              fontSize: "0.6rem",
              fontWeight: "800",
              color: typeColor,
              padding: "0.15rem 0.5rem",
              borderRadius: "999px",
              backgroundColor: `${typeColor}20`,
              border: `1px solid ${typeColor}40`,
            }}
          >
            {typeLabel}
          </span>
          {isBelonging && (
            <span
              style={{
                fontSize: "0.58rem",
                fontWeight: "800",
                color: C.info,
                padding: "0.15rem 0.5rem",
                borderRadius: "999px",
                backgroundColor: "rgba(59, 130, 246, 0.15)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                display: "flex",
                alignItems: "center",
                gap: "0.2rem",
              }}
            >
              <Package size={10} />
              مفقودات
            </span>
          )}
          {caseData.priority === "urgent" && !isDelivered && (
            <span
              style={{
                fontSize: "0.58rem",
                fontWeight: "800",
                color: "#FFFFFF",
                padding: "0.15rem 0.5rem",
                borderRadius: "999px",
                backgroundColor: C.danger,
              }}
            >
              عاجل
            </span>
          )}
        </div>
      </div>

      <ChevronLeft size={18} style={{ color: C.textMuted, flexShrink: 0 }} />
    </button>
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
      <BookOpen
        size={48}
        style={{ color: C.textMuted, marginBottom: "1rem" }}
      />
      <p style={{ margin: 0 }}>{text}</p>
    </div>
  );
}