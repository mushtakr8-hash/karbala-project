import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  subscribeToCases,
  subscribeToUsers,
} from "../../services/firestore";
import { saveCasesLocal } from "../../offline/db";
import type { Case, User, BelongingType } from "../../types";
import {
  ClipboardList,
  Search,
  X,
  AlertCircle,
  CheckCircle2,
  MapPin,
  User as UserIcon,
  Clock,
  ChevronLeft,
  ChevronDown,
  Hash,
  Plus,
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
  Filter,
  ScanFace,
} from "lucide-react";
import FaceMatchModal from "../../components/common/FaceMatchModal";
import ImageViewer from "../../components/common/ImageViewer";

const C = {
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
  bgInput: "var(--bg-input)",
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

export const BELONGING_LABELS: Record<BelongingType, string> = {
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

export function BelongingIcon({
  type,
  size = 20,
}: {
  type?: BelongingType;
  size?: number;
}) {
  switch (type) {
    case "mobile": return <Smartphone size={size} />;
    case "bag": return <Briefcase size={size} />;
    case "id_card": return <CreditCard size={size} />;
    case "wallet": return <Wallet size={size} />;
    case "keys": return <Key size={size} />;
    case "glasses": return <Glasses size={size} />;
    case "watch": return <Watch size={size} />;
    case "documents": return <FileCheck size={size} />;
    case "clothes": return <Shirt size={size} />;
    default: return <Box size={size} />;
  }
}

function safeStr(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

export default function CasesManagement() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [cases, setCases] = useState<Case[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const [selectedAgentCode, setSelectedAgentCode] = useState<string | null>(null);
  const [showAgentMenu, setShowAgentMenu] = useState(false);

  const [isFaceMatchOpen, setIsFaceMatchOpen] = useState(false);
  const [viewerImage, setViewerImage] = useState<string | null>(null);

  const urlFilter = (searchParams.get("filter") as FilterType) || "all";
  const [filter, setFilter] = useState<FilterType>(urlFilter);

  useEffect(() => {
    const newFilter = (searchParams.get("filter") as FilterType) || "all";
    setFilter(newFilter);
  }, [searchParams]);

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

  const agentsWithCases = useMemo(() => {
    const agentCounts = new Map<string, number>();
    cases.forEach((c) => {
      const code = safeStr(c.reportedBy);
      if (code) {
        agentCounts.set(code, (agentCounts.get(code) || 0) + 1);
      }
    });
    return users
      .filter((u) => u.role === "agent")
      .map((u) => ({
        code: u.code,
        name: u.name,
        employeeId: u.employeeId,
        count: agentCounts.get(u.code) || 0,
        active: u.active,
      }))
      .sort((a, b) => b.count - a.count);
  }, [users, cases]);

  const selectedAgent = useMemo(() => {
    if (!selectedAgentCode) return null;
    return agentsWithCases.find((a) => a.code === selectedAgentCode) || null;
  }, [selectedAgentCode, agentsWithCases]);

  const filteredCases = useMemo(() => {
    let result = cases;
    if (selectedAgentCode) {
      result = result.filter((c) => safeStr(c.reportedBy) === selectedAgentCode);
    }
    if (filter === "person") {
      result = result.filter((c) => c.category === "person");
    } else if (filter === "belonging") {
      result = result.filter((c) => c.category === "belonging");
    } else if (filter === "lost") {
      result = result.filter((c) => c.type === "lost" && c.status !== "delivered");
    } else if (filter === "found") {
      result = result.filter((c) => c.type === "found" && c.status !== "delivered");
    } else if (filter === "delivered") {
      result = result.filter((c) => c.status === "delivered");
    } else if (filter === "urgent") {
      result = result.filter((c) => c.priority === "urgent" && c.status !== "delivered");
    }

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter((c) => {
        const fullName = safeStr(c.fullName).toLowerCase();
        const ownerName = safeStr(c.ownerName).toLowerCase();
        const caseNumber = safeStr(c.caseNumber).toLowerCase();
        const province = safeStr(c.province).toLowerCase();
        const currentPillar = safeStr(c.currentPillar).toLowerCase();
        return (
          fullName.includes(q) ||
          ownerName.includes(q) ||
          caseNumber.includes(q) ||
          province.includes(q) ||
          currentPillar.includes(q)
        );
      });
    }
    return result.sort((a, b) => b.reportedAt - a.reportedAt);
  }, [cases, query, filter, selectedAgentCode]);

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
            <ClipboardList size={28} style={{ color: C.gold }} />
            إدارة الحالات
          </h1>

          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={() => setIsFaceMatchOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.7rem 1.25rem",
                borderRadius: "10px",
                border: `2px solid ${C.info}`,
                backgroundColor: "transparent",
                color: C.info,
                fontWeight: "800",
                fontSize: "0.85rem",
                cursor: "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <ScanFace size={18} />
              المطابقة الذكية
            </button>

            <button
              onClick={() => navigate("/admin/cases/add")}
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
              إضافة حالة
            </button>
          </div>
        </div>

        <p
          style={{
            fontSize: "0.8rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          اضغط على بطاقة الحالة لعرض التفاصيل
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

        <div
          style={{
            display: "flex",
            gap: "0.4rem",
            flexWrap: "wrap",
            alignItems: "center",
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

          <button
            onClick={() => setShowAgentMenu(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.45rem 0.85rem",
              borderRadius: "8px",
              fontWeight: "700",
              fontSize: "0.75rem",
              cursor: "pointer",
              marginRight: "auto",
              border: selectedAgent
                ? `2px solid ${C.success}`
                : `2px solid ${C.border}`,
              backgroundColor: selectedAgent
                ? "rgba(16, 185, 129, 0.15)"
                : "transparent",
              color: selectedAgent ? C.success : C.textSecondary,
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Filter size={14} />
            {selectedAgent ? selectedAgent.name : "كل العناصر"}
            {selectedAgent ? (
              <X
                size={12}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedAgentCode(null);
                }}
              />
            ) : (
              <ChevronDown size={14} />
            )}
          </button>
        </div>

        {selectedAgent && (
          <div
            style={{
              marginTop: "0.75rem",
              padding: "0.6rem 0.85rem",
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              border: `1px solid ${C.success}44`,
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <span style={{ fontSize: "1rem" }}>
                {selectedAgent.active ? "😀" : "😔"}
              </span>
              <span
                style={{
                  fontSize: "0.8rem",
                  fontWeight: "800",
                  color: C.success,
                }}
              >
                حالات العنصر: {selectedAgent.name} ({filteredCases.length})
              </span>
            </div>
            <button
              onClick={() => setSelectedAgentCode(null)}
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${C.success}55`,
                backgroundColor: "transparent",
                color: C.success,
                fontSize: "0.7rem",
                fontWeight: "800",
                cursor: "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              إلغاء الفلتر
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <EmptyState text="جارٍ التحميل..." />
      ) : filteredCases.length === 0 ? (
        <EmptyState
          text={stats.total === 0 ? "لا توجد حالات بعد" : "لا توجد نتائج"}
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "0.75rem",
          }}
        >
          {filteredCases.map((c) => (
            <CaseCard
              key={c.id}
              caseData={c}
              reporterName={
                users.find((u) => u.code === c.reportedBy)?.name ||
                c.reportedByName
              }
              onClick={() => navigate(`/admin/cases/${c.id}`)}
              onViewImage={(img) => setViewerImage(img)}
            />
          ))}
        </div>
      )}

      {showAgentMenu && (
        <div
          onClick={() => setShowAgentMenu(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 999999,
            direction: "rtl",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: C.bgCard,
              border: `2px solid ${C.gold}`,
              borderRadius: "16px",
              padding: "1rem",
              width: "100%",
              maxWidth: "400px",
              maxHeight: "80vh",
              overflowY: "auto",
              boxShadow: "0 20px 60px rgba(0,0,0,0.8)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "0.75rem",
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
                  gap: "0.4rem",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                <Filter size={18} style={{ color: C.gold }} />
                اختر عنصراً
              </h3>
              <button
                onClick={() => setShowAgentMenu(false)}
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "6px",
                  border: "1px solid rgba(220, 38, 38, 0.3)",
                  backgroundColor: "rgba(220, 38, 38, 0.12)",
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

            <button
              onClick={() => {
                setSelectedAgentCode(null);
                setShowAgentMenu(false);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                padding: "0.75rem 0.85rem",
                borderRadius: "8px",
                border: "none",
                backgroundColor: !selectedAgentCode
                  ? "rgba(201, 162, 39, 0.15)"
                  : "transparent",
                color: !selectedAgentCode ? C.gold : C.textPrimary,
                cursor: "pointer",
                fontSize: "0.85rem",
                fontWeight: "800",
                textAlign: "right",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                marginBottom: "0.25rem",
              }}
            >
              <span>عرض الكل</span>
              <span
                style={{
                  fontSize: "0.65rem",
                  padding: "0.15rem 0.5rem",
                  borderRadius: "4px",
                  backgroundColor: `${C.gold}22`,
                  color: C.gold,
                  fontWeight: "800",
                }}
              >
                {stats.total}
              </span>
            </button>

            <div
              style={{
                height: "1px",
                backgroundColor: C.border,
                margin: "0.5rem 0",
              }}
            />

            {agentsWithCases.length === 0 ? (
              <p
                style={{
                  padding: "1rem",
                  textAlign: "center",
                  fontSize: "0.75rem",
                  color: C.textMuted,
                  margin: 0,
                }}
              >
                لا يوجد عناصر
              </p>
            ) : (
              agentsWithCases.map((agent) => (
                <button
                  key={agent.code}
                  onClick={() => {
                    setSelectedAgentCode(agent.code);
                    setShowAgentMenu(false);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    width: "100%",
                    padding: "0.7rem 0.85rem",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor:
                      selectedAgentCode === agent.code
                        ? "rgba(16, 185, 129, 0.15)"
                        : "transparent",
                    color:
                      selectedAgentCode === agent.code
                        ? C.success
                        : C.textPrimary,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                    fontWeight: "700",
                    textAlign: "right",
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                    marginBottom: "0.2rem",
                  }}
                  onMouseEnter={(e) => {
                    if (selectedAgentCode !== agent.code) {
                      e.currentTarget.style.backgroundColor =
                        "rgba(201, 162, 39, 0.08)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedAgentCode !== agent.code) {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.6rem",
                    }}
                  >
                    <span style={{ fontSize: "1rem" }}>
                      {agent.active ? "😀" : "😔"}
                    </span>
                    <div style={{ textAlign: "right" }}>
                      <div
                        style={{
                          fontSize: "0.85rem",
                          fontWeight: "800",
                          color: "inherit",
                        }}
                      >
                        {agent.name}
                      </div>
                      {agent.employeeId && (
                        <div
                          style={{
                            fontSize: "0.65rem",
                            color: C.textMuted,
                            fontWeight: "700",
                            marginTop: "0.1rem",
                          }}
                          dir="ltr"
                        >
                          {agent.employeeId}
                        </div>
                      )}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      padding: "0.15rem 0.5rem",
                      borderRadius: "6px",
                      backgroundColor: `${C.info}22`,
                      color: C.info,
                      fontWeight: "800",
                    }}
                  >
                    {agent.count}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <FaceMatchModal
        isOpen={isFaceMatchOpen}
        onClose={() => setIsFaceMatchOpen(false)}
        allCases={cases}
      />

      <ImageViewer
        isOpen={!!viewerImage}
        imageUrl={viewerImage}
        onClose={() => setViewerImage(null)}
      />
    </AdminLayout>
  );
}function CaseCard({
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
  const TypeIcon = isDelivered ? CheckCircle2 : isLost ? AlertCircle : CheckCircle2;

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
        backgroundColor: C.bgCard,
        border: `2px solid ${isBelonging ? `${C.info}40` : C.border}`,
        borderRadius: "12px",
        padding: "1rem",
        cursor: "pointer",
        textAlign: "right",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        transition: "background-color 0.15s",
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
          gap: "0.65rem",
          marginBottom: "0.75rem",
        }}
      >
        {caseData.photoDataUrl ? (
          <img
            src={caseData.photoDataUrl}
            alt="صورة"
            onClick={(e) => {
              e.stopPropagation();
              onViewImage(caseData.photoDataUrl!);
            }}
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              objectFit: "cover",
              cursor: "zoom-in",
              border: `2px solid ${typeColor}60`,
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              backgroundColor: isBelonging ? "rgba(59, 130, 246, 0.15)" : `${typeColor}20`,
              border: isBelonging ? `2px solid rgba(59, 130, 246, 0.5)` : `2px solid ${typeColor}60`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: isBelonging ? C.info : typeColor,
              flexShrink: 0,
            }}
          >
            {isBelonging ? <BelongingIcon type={caseData.belongingType} size={22} /> : <TypeIcon size={20} />}
          </div>
        )}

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
            {primaryTitle}
          </h3>

          {secondaryLine && (
            <p
              style={{
                fontSize: "0.7rem",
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
                  fontSize: "0.6rem",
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
                  fontSize: "0.6rem",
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

        <ChevronLeft size={18} style={{ color: C.textMuted }} />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "0.5rem",
          fontSize: "0.72rem",
          color: C.textMuted,
          fontWeight: "600",
        }}
      >
        {!isBelonging && caseData.age && (
          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <UserIcon size={12} />
            {caseData.age} سنة
          </span>
        )}
        {isBelonging && caseData.ownerPhone && (
          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <Hash size={12} />
            <span dir="ltr">{caseData.ownerPhone}</span>
          </span>
        )}
        {caseData.currentPillar && (
          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <MapPin size={12} />
            <span
              style={{
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {caseData.currentPillar}
            </span>
          </span>
        )}
        <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
          <Clock size={12} />
          {getTimeAgo(caseData.reportedAt)}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: "0.6rem",
          paddingTop: "0.6rem",
          borderTop: `1px solid ${C.borderLight}`,
          fontSize: "0.68rem",
        }}
      >
        <span style={{ color: C.gold, fontWeight: "800" }} dir="ltr">
          {caseData.caseNumber}
        </span>
        <span
          style={{
            color: C.textMuted,
            fontWeight: "700",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            maxWidth: "50%",
          }}
        >
          {reporterName}
        </span>
      </div>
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
      <ClipboardList
        size={48}
        style={{ color: C.textMuted, marginBottom: "1rem" }}
      />
      <p style={{ margin: 0 }}>{text}</p>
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