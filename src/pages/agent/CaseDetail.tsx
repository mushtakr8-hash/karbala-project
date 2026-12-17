import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AgentLayout from "../../components/agent/AgentLayout";
import { useAuth } from "../../hooks/useAuth";
import {
  getCase,
  generateId,
  addAuditLog,
  updateCase,
} from "../../services/firestore";
import { getCaseLocal, saveCaseLocal } from "../../offline/db";
import type {
  Case,
  Gender,
  HealthStatus,
  CasePriority,
  BelongingType,
} from "../../types";
import { DEFAULT_AGENT_PERMISSIONS } from "../../types";
import toast from "react-hot-toast";
import {
  User,
  MapPin,
  Calendar,
  FileText,
  Activity,
  Phone,
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  X,
  Save,
  Trash2,
  Copy,
  Edit3,
  BadgeCheck,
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
  Heart,
} from "lucide-react";

const C = {
  bgCard: "var(--bg-card)",
  bgSecondary: "var(--bg-secondary)",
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

const HEALTH_OPTIONS: {
  key: HealthStatus;
  label: string;
  color: string;
  bg: string;
}[] = [
  { key: "good", label: "سليم", color: "#10B981", bg: "rgba(16, 185, 129, 0.15)" },
  { key: "injured", label: "مصاب", color: "#F59E0B", bg: "rgba(245, 158, 11, 0.15)" },
  { key: "critical", label: "حرجة", color: "#DC2626", bg: "rgba(220, 38, 38, 0.15)" },
  { key: "unknown", label: "غير معروفة", color: "#64748B", bg: "rgba(100, 116, 139, 0.15)" },
];

const BELONGING_TYPES: {
  key: BelongingType;
  label: string;
  icon: React.ReactNode;
}[] = [
  { key: "mobile", label: "موبايل", icon: <Smartphone size={18} /> },
  { key: "bag", label: "حقيبة", icon: <Briefcase size={18} /> },
  { key: "id_card", label: "هوية", icon: <CreditCard size={18} /> },
  { key: "wallet", label: "محفظة", icon: <Wallet size={18} /> },
  { key: "keys", label: "مفاتيح", icon: <Key size={18} /> },
  { key: "glasses", label: "نظارة", icon: <Glasses size={18} /> },
  { key: "watch", label: "ساعة", icon: <Watch size={18} /> },
  { key: "documents", label: "وثائق", icon: <FileCheck size={18} /> },
  { key: "clothes", label: "ملابس", icon: <Shirt size={18} /> },
  { key: "other", label: "أخرى", icon: <Box size={18} /> },
];

export default function CaseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [caseData, setCaseData] = useState<Case | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const permissions = user?.permissions || DEFAULT_AGENT_PERMISSIONS;
  const canDeliver = permissions.canDeliverCase;
  const canDelete = permissions.canDeleteCase;
  const canEdit = permissions.canEditCase;

  useEffect(() => {
    const load = async () => {
      if (!id) return;

        try {
        const remote = await getCase(id);
        if (remote) {
          setCaseData(remote);
          // ⚡ لا نحفظ في IndexedDB لتجنب مشاكل الصور الكبيرة
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn("Remote load failed:", err);
      }

      try {
        const local = await getCaseLocal(id);
        if (local) setCaseData(local);
      } catch (err) {
        console.error("Local load error:", err);
      }

      setLoading(false);
    };

    load();
  }, [id]);

  const copyCaseInfo = async () => {
    if (!caseData) return;

    const empId = caseData.reportedByEmployeeId || "بدون رمز";
    const isBelonging = caseData.category === "belonging";

    let text = "";

    if (isBelonging) {
      const belongingLabel = getBelongingLabel(caseData.belongingType);
      text = `
📦 معلومات المفقودات
━━━━━━━━━━━━━━━━━━━━━━
🔢 رقم الحالة: ${caseData.caseNumber}
📌 النوع: ${caseData.type === "lost" ? "فقدان" : "عثور"}
🏷️ الشيء: ${belongingLabel}
${caseData.priority === "urgent" ? "⚠️ عاجل\n" : ""}
━━━━━━━━━━━━━━━━━━━━━━
👤 اسم صاحب الشيء: ${caseData.ownerName || caseData.fullName || "غير معروف"}
${caseData.ownerPhone ? `📞 هاتف المالك: ${caseData.ownerPhone}\n` : ""}
━━━━━━━━━━━━━━━━━━━━━━
📍 المكان: ${caseData.currentPillar || "غير محدد"}
📅 تاريخ التسجيل: ${new Date(caseData.reportedAt).toLocaleString("ar-IQ")}
🏷️ رمز العنصر: ${empId}
━━━━━━━━━━━━━━━━━━━━━━
${caseData.description ? `📝 الوصف:\n${caseData.description}\n━━━━━━━━━━━━━━━━━━━━━━\n` : ""}
${caseData.status === "delivered" && caseData.delivery ? `✅ تم التسليم
👤 المستلم: ${caseData.delivery.receiverName}
📞 الهاتف: ${caseData.delivery.receiverPhone}
📅 تاريخ التسليم: ${new Date(caseData.delivery.deliveredAt).toLocaleString("ar-IQ")}
🏷️ رمز الذي سلّم: ${caseData.delivery.deliveredByEmployeeId || "بدون رمز"}` : ""}
`.trim();
    } else {
      text = `
👤 معلومات الشخص
━━━━━━━━━━━━━━━━━━━━━━
🔢 رقم الحالة: ${caseData.caseNumber}
📌 النوع: ${caseData.type === "lost" ? "فقدان" : "عثور"}
${caseData.priority === "urgent" ? "⚠️ عاجل\n" : ""}
━━━━━━━━━━━━━━━━━━━━━━
👤 الاسم: ${caseData.fullName || "غير معروف"}
🎂 العمر: ${caseData.age || "غير محدد"} سنة
👥 الجنس: ${caseData.gender === "male" ? "ذكر" : "أنثى"}
🏠 السكن: ${caseData.province || "غير محدد"}
💊 الحالة الصحية: ${getHealthLabel(caseData.healthStatus)}
━━━━━━━━━━━━━━━━━━━━━━
📍 المكان: ${caseData.currentPillar || "غير محدد"}
📅 تاريخ التسجيل: ${new Date(caseData.reportedAt).toLocaleString("ar-IQ")}
🏷️ رمز العنصر: ${empId}
━━━━━━━━━━━━━━━━━━━━━━
${caseData.description ? `📝 الوصف:\n${caseData.description}\n━━━━━━━━━━━━━━━━━━━━━━\n` : ""}
${caseData.status === "delivered" && caseData.delivery ? `✅ تم التسليم
👤 المستلم: ${caseData.delivery.receiverName}
📞 الهاتف: ${caseData.delivery.receiverPhone}
📅 تاريخ التسليم: ${new Date(caseData.delivery.deliveredAt).toLocaleString("ar-IQ")}
🏷️ رمز الذي سلّم: ${caseData.delivery.deliveredByEmployeeId || "بدون رمز"}` : ""}
`.trim();
    }

    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ معلومات الحالة");
    } catch (err) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      toast.success("تم نسخ معلومات الحالة");
    }
  };

  const handleDelete = async () => {
    if (!caseData || !user) return;
    if (!confirm("حذف هذه الحالة نهائياً؟")) return;

    setSaving(true);
    try {
      const { deleteCase: deleteCaseFn } = await import(
        "../../services/firestore"
      );
      await deleteCaseFn(caseData.id);
      await addAuditLog({
        id: generateId("log"),
        action: "delete_case",
        by: user.code,
        byName: user.name,
        at: Date.now(),
        target: caseData.id,
        details: { caseNumber: caseData.caseNumber },
      });
      toast.success("تم حذف الحالة");
      setTimeout(() => navigate("/agent/my-cases"), 500);
    } catch (err) {
      console.error(err);
      toast.error("فشل الحذف");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AgentLayout showBack>
        <div
          style={{
            textAlign: "center",
            padding: "3rem",
            color: C.textMuted,
            fontWeight: "700",
          }}
        >
          جارٍ التحميل...
        </div>
      </AgentLayout>
    );
  }

  if (!caseData) {
    return (
      <AgentLayout showBack>
        <div
          style={{
            textAlign: "center",
            padding: "3rem 1rem",
            backgroundColor: C.bgCard,
            border: `2px dashed ${C.border}`,
            borderRadius: "12px",
          }}
        >
          <AlertCircle
            size={48}
            style={{ color: C.textMuted, marginBottom: "1rem" }}
          />
          <h2 style={{ color: C.textPrimary, fontWeight: "800" }}>
            الحالة غير موجودة
          </h2>
          <button
            onClick={() => navigate("/agent/my-cases")}
            style={{
              marginTop: "1rem",
              padding: "0.7rem 1.5rem",
              borderRadius: "10px",
              border: "none",
              background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
              color: "#0A1420",
              fontWeight: "800",
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            العودة للبلاغات
          </button>
        </div>
      </AgentLayout>
    );
  }

  const isLost = caseData.type === "lost";
  const isDelivered = caseData.status === "delivered";
  const isBelonging = caseData.category === "belonging";

  const typeColor = isDelivered ? C.info : isLost ? C.danger : C.success;
  const typeLabel = isDelivered ? "تم التسليم" : isLost ? "فقدان" : "عثور";
  const categoryLabel = isBelonging ? "مفقودات" : "شخص";
  const categoryColor = isBelonging ? C.info : C.gold;

  return (
    <AgentLayout showBack>
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${typeColor}`,
          borderRadius: "12px",
          padding: "1.15rem",
          marginBottom: "1rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: "800",
                color: typeColor,
                padding: "0.3rem 0.75rem",
                borderRadius: "999px",
                backgroundColor: `${typeColor}20`,
                border: `1px solid ${typeColor}40`,
              }}
            >
              {typeLabel}
            </span>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: "800",
                color: categoryColor,
                padding: "0.3rem 0.75rem",
                borderRadius: "999px",
                backgroundColor: `${categoryColor}20`,
                border: `1px solid ${categoryColor}40`,
                display: "flex",
                alignItems: "center",
                gap: "0.25rem",
              }}
            >
              {isBelonging ? <Package size={12} /> : <User size={12} />}
              {categoryLabel}
            </span>
          </div>
          <span
            style={{
              fontSize: "0.82rem",
              fontWeight: "800",
              color: C.gold,
              letterSpacing: "0.05em",
            }}
            dir="ltr"
          >
            {caseData.caseNumber}
          </span>
        </div>

        {caseData.reportedByEmployeeId && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              marginBottom: "0.5rem",
            }}
          >
            <BadgeCheck size={14} style={{ color: C.gold }} />
            <span
              style={{
                fontSize: "0.68rem",
                color: C.gold,
                fontWeight: "800",
                letterSpacing: "0.05em",
              }}
              dir="ltr"
            >
              {caseData.reportedByEmployeeId}
            </span>
          </div>
        )}

        <h1
          style={{
            fontSize: "1.3rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.5rem",
          }}
        >
          {isBelonging
            ? getBelongingLabel(caseData.belongingType)
            : caseData.fullName || "بدون اسم"}
        </h1>

        {isBelonging && caseData.ownerName && (
          <p
            style={{
              fontSize: "0.85rem",
              color: C.textSecondary,
              margin: 0,
              marginBottom: "0.5rem",
              fontWeight: "600",
            }}
          >
            صاحب الشيء: <strong style={{ color: C.textPrimary }}>{caseData.ownerName}</strong>
          </p>
        )}

        {caseData.priority === "urgent" && !isDelivered && (
          <span
            style={{
              fontSize: "0.68rem",
              fontWeight: "800",
              color: "#FFFFFF",
              padding: "0.2rem 0.6rem",
              borderRadius: "999px",
              backgroundColor: C.danger,
            }}
          >
            ⚠ عاجل
          </span>
        )}

        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            marginTop: "0.85rem",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={copyCaseInfo}
            style={{
              flex: 1,
              minWidth: "100px",
              padding: "0.7rem 0.9rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.78rem",
              border: `2px solid ${C.info}`,
              backgroundColor: "rgba(59, 130, 246, 0.1)",
              color: C.info,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Copy size={16} />
            نسخ
          </button>

          {canEdit && !isDelivered && (
            <button
              onClick={() => setShowEditModal(true)}
              style={{
                flex: 1,
                minWidth: "100px",
                padding: "0.7rem 0.9rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.78rem",
                border: `2px solid ${C.gold}`,
                backgroundColor: "rgba(201, 162, 39, 0.1)",
                color: C.gold,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.4rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <Edit3 size={16} />
              تعديل
            </button>
          )}

          {canDeliver && !isDelivered && (
            <button
              onClick={() => setShowDeliveryModal(true)}
              style={{
                flex: 1,
                minWidth: "120px",
                padding: "0.7rem 0.9rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.78rem",
                border: "none",
                background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
                color: "#0A1420",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.4rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <CheckCircle2 size={16} />
              تسليم
            </button>
          )}

          {canDelete && !isDelivered && (
            <button
              onClick={handleDelete}
              disabled={saving}
              style={{
                padding: "0.7rem 0.9rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.78rem",
                border: `2px solid ${C.danger}`,
                backgroundColor: "rgba(220, 38, 38, 0.1)",
                color: C.danger,
                cursor: saving ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.4rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                opacity: saving ? 0.6 : 1,
              }}
            >
              <Trash2 size={16} />
              حذف
            </button>
          )}
        </div>

        {isDelivered && (
          <div
            style={{
              marginTop: "0.85rem",
              padding: "0.6rem 0.85rem",
              borderRadius: "10px",
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              border: `1px solid ${C.success}`,
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              fontSize: "0.75rem",
              color: C.success,
              fontWeight: "700",
            }}
          >
            <CheckCircle2 size={16} />
            تم تسليم هذه الحالة بنجاح
          </div>
        )}
      </div>

      {isBelonging ? (
        <>
          <Section title="تفاصيل الشيء" icon={<Package size={18} />}>
            <InfoRow
              icon={<Box size={14} />}
              label="نوع الشيء"
              value={getBelongingLabel(caseData.belongingType)}
            />
            <InfoRow
              icon={<User size={14} />}
              label="صاحب الشيء"
              value={caseData.ownerName || "غير محدد"}
            />
            {caseData.ownerPhone && (
              <InfoRow
                icon={<Phone size={14} />}
                label="هاتف المالك"
                value={caseData.ownerPhone}
                mono
              />
            )}
          </Section>

          {caseData.description && (
            <Section title="الوصف والملاحظات" icon={<FileText size={18} />}>
              <p
                style={{
                  fontSize: "0.88rem",
                  color: C.textPrimary,
                  margin: 0,
                  lineHeight: "1.7",
                  whiteSpace: "pre-wrap",
                }}
              >
                {caseData.description}
              </p>
            </Section>
          )}
        </>
      ) : (
        <>
          <Section title="المعلومات الأساسية" icon={<User size={18} />}>
            <InfoRow
              icon={<User size={14} />}
              label="العمر"
              value={`${caseData.age || "غير محدد"} سنة`}
            />
            <InfoRow
              icon={<Info size={14} />}
              label="الجنس"
              value={caseData.gender === "male" ? "ذكر" : "أنثى"}
            />
            <InfoRow
              icon={<MapPin size={14} />}
              label="السكن"
              value={caseData.province || "غير محدد"}
            />
            <InfoRow
              icon={<Heart size={14} />}
              label="الحالة الصحية"
              value={getHealthLabel(caseData.healthStatus)}
            />
          </Section>

          {caseData.description && (
            <Section title="الوصف والملاحظات" icon={<FileText size={18} />}>
              <p
                style={{
                  fontSize: "0.88rem",
                  color: C.textPrimary,
                  margin: 0,
                  lineHeight: "1.7",
                  whiteSpace: "pre-wrap",
                }}
              >
                {caseData.description}
              </p>
            </Section>
          )}
        </>
      )}

      <Section title="المكان" icon={<MapPin size={18} />}>
        <InfoRow
          icon={<MapPin size={14} />}
          label="الموقع"
          value={caseData.currentPillar || "غير محدد"}
        />
        {caseData.reportedLocation.lat !== 0 && (
          <InfoRow
            icon={<MapPin size={14} />}
            label="الإحداثيات"
            value={`${caseData.reportedLocation.lat.toFixed(
              4
            )}, ${caseData.reportedLocation.lng.toFixed(4)}`}
            mono
          />
        )}
      </Section>

      <Section title="تفاصيل التسجيل" icon={<Clock size={18} />}>
        <InfoRow
          icon={<BadgeCheck size={14} />}
          label="رمز العنصر"
          value={caseData.reportedByEmployeeId || "بدون رمز"}
          mono
        />
        <InfoRow
          icon={<Calendar size={14} />}
          label="التاريخ"
          value={new Date(caseData.reportedAt).toLocaleString("ar-IQ")}
        />
      </Section>

      {isDelivered && caseData.delivery && (
        <Section title="معلومات التسليم" icon={<CheckCircle2 size={18} />}>
          <InfoRow
            icon={<User size={14} />}
            label="المستلم"
            value={caseData.delivery.receiverName}
          />
          <InfoRow
            icon={<Info size={14} />}
            label="صلة القرابة"
            value={caseData.delivery.relation}
          />
          <InfoRow
            icon={<Phone size={14} />}
            label="الهاتف"
            value={caseData.delivery.receiverPhone}
            mono
          />
          <InfoRow
            icon={<Calendar size={14} />}
            label="تاريخ التسليم"
            value={new Date(caseData.delivery.deliveredAt).toLocaleString(
              "ar-IQ"
            )}
          />
          {caseData.delivery.deliveredByEmployeeId && (
            <InfoRow
              icon={<BadgeCheck size={14} />}
              label="رمز من سلّم"
              value={caseData.delivery.deliveredByEmployeeId}
              mono
            />
          )}
          {caseData.delivery.notes && (
            <InfoRow
              icon={<FileText size={14} />}
              label="ملاحظات"
              value={caseData.delivery.notes}
            />
          )}
        </Section>
      )}

      {showDeliveryModal && user && (
        <DeliveryModal
          caseData={caseData}
          agentCode={user.code}
          agentName={user.name}
          agentEmployeeId={user.employeeId}
          onClose={() => setShowDeliveryModal(false)}
          onSave={(updated) => {
            setCaseData(updated);
            setShowDeliveryModal(false);
          }}
        />
      )}

      {showEditModal && (
        <EditModal
          caseData={caseData}
          onClose={() => setShowEditModal(false)}
          onSave={(updated) => {
            setCaseData(updated);
            setShowEditModal(false);
          }}
        />
      )}
    </AgentLayout>
  );
}

// ═══════════════════════════════════════════
// نافذة التسليم — مُصلحة
// ═══════════════════════════════════════════

function DeliveryModal({
  caseData,
  agentCode,
  agentName,
  agentEmployeeId,
  onClose,
  onSave,
}: {
  caseData: Case;
  agentCode: string;
  agentName: string;
  agentEmployeeId?: string;
  onClose: () => void;
  onSave: (updated: Case) => void;
}) {
  const [form, setForm] = useState({
    receiverName: "",
    relation: "",
    receiverPhone: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const isBelonging = caseData.category === "belonging";

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.receiverName.trim()) e.receiverName = "اسم المستلم مطلوب";
    if (!form.relation.trim()) e.relation = "صلة القرابة مطلوبة";
    if (!/^\d{11}$/.test(form.receiverPhone))
      e.receiverPhone = "رقم الهاتف يجب أن يكون 11 رقماً";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const now = Date.now();

      // ⚡ بناء deliveryInfo بدون undefined
      const deliveryInfo: Record<string, unknown> = {
        receiverName: form.receiverName.trim(),
        relation: form.relation.trim(),
        receiverPhone: form.receiverPhone,
        deliveredBy: agentCode,
        deliveredByName: agentName,
        deliveredAt: now,
      };

      if (agentEmployeeId) {
        deliveryInfo.deliveredByEmployeeId = agentEmployeeId;
      }

      if (form.notes.trim()) {
        deliveryInfo.notes = form.notes.trim();
      }

      // ⚡ استخدام updateCase المحصّنة
      const success = await updateCase(caseData.id, {
        status: "delivered",
        delivery: deliveryInfo as Case["delivery"],
      });

      if (!success) {
        throw new Error("فشل التحديث");
      }

      const updatedCase: Case = {
        ...caseData,
        status: "delivered",
        delivery: deliveryInfo as Case["delivery"],
        updatedAt: now,
      };

      await saveCaseLocal(updatedCase);

      await addAuditLog({
        id: generateId("log"),
        action: "deliver_case",
        by: agentCode,
        byName: agentName,
        at: now,
        target: caseData.id,
        details: {
          caseNumber: caseData.caseNumber,
          receiverName: form.receiverName,
        },
      });

      toast.success("تم تسليم الحالة بنجاح");
      onSave(updatedCase);
    } catch (err) {
      console.error("Delivery error:", err);
      toast.error("فشل التسليم");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell onClose={onClose} borderColor={C.success}>
      <ModalHeader
        icon={<CheckCircle2 size={22} style={{ color: C.success }} />}
        title={isBelonging ? "تسليم المفقودات" : "تسليم الحالة"}
        onClose={onClose}
      />

      <div
        style={{
          backgroundColor: "rgba(201, 162, 39, 0.08)",
          border: `1px solid ${C.border}`,
          borderRadius: "10px",
          padding: "0.75rem",
          marginBottom: "1.25rem",
        }}
      >
        <p
          style={{
            fontSize: "1rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
          }}
        >
          {isBelonging
            ? getBelongingLabel(caseData.belongingType)
            : caseData.fullName || "بدون اسم"}
        </p>
        {isBelonging && caseData.ownerName && (
          <p
            style={{
              fontSize: "0.75rem",
              color: C.textSecondary,
              margin: "0.2rem 0 0 0",
              fontWeight: "600",
            }}
          >
            المالك: {caseData.ownerName}
          </p>
        )}
        <p
          style={{
            fontSize: "0.7rem",
            color: C.gold,
            margin: "0.2rem 0 0 0",
            fontWeight: "800",
          }}
          dir="ltr"
        >
          {caseData.caseNumber}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
      >
        <Field
          label={isBelonging ? "اسم مستلم الشيء" : "اسم المستلم"}
          error={errors.receiverName}
          required
        >
          <input
            type="text"
            value={form.receiverName}
            onChange={(e) =>
              setForm({ ...form, receiverName: e.target.value })
            }
            placeholder="مثال: أحمد علي حسين"
            style={inputStyle}
          />
        </Field>

        <Field
          label={isBelonging ? "صلة القرابة بالمالك" : "صلة القرابة"}
          error={errors.relation}
          required
        >
          <input
            type="text"
            value={form.relation}
            onChange={(e) => setForm({ ...form, relation: e.target.value })}
            placeholder="مثال: أخ، والد، عم"
            style={inputStyle}
          />
        </Field>

        <Field label="رقم الهاتف (11 رقم)" error={errors.receiverPhone} required>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={11}
            value={form.receiverPhone}
            onChange={(e) =>
              setForm({
                ...form,
                receiverPhone: e.target.value.replace(/\D/g, ""),
              })
            }
            placeholder="07XXXXXXXXX"
            dir="ltr"
            style={inputStyle}
          />
        </Field>

        <Field label="ملاحظات (اختياري)">
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            rows={2}
            style={{ ...inputStyle, resize: "vertical", minHeight: "60px" }}
          />
        </Field>

        <ModalButtons
          onCancel={onClose}
          submitLabel="تأكيد التسليم"
          saving={saving}
          variant="success"
        />
      </form>
    </ModalShell>
  );
}

// ═══════════════════════════════════════════
// نافذة التعديل
// ═══════════════════════════════════════════

function EditModal({
  caseData,
  onClose,
  onSave,
}: {
  caseData: Case;
  onClose: () => void;
  onSave: (updated: Case) => void;
}) {
  const isBelonging = caseData.category === "belonging";

  const [form, setForm] = useState({
    type: caseData.type,
    fullName: caseData.fullName || "",
    age: String(caseData.age || ""),
    gender: (caseData.gender || "male") as Gender,
    province: caseData.province || "",
    currentPillar: caseData.currentPillar || "",
    description: caseData.description || "",
    healthStatus: (caseData.healthStatus || "good") as HealthStatus,
    priority: caseData.priority as CasePriority,
    belongingType: (caseData.belongingType || "mobile") as BelongingType,
    ownerName: caseData.ownerName || "",
    ownerPhone: caseData.ownerPhone || "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const validate = (): boolean => {
    const e: Record<string, string> = {};

    if (isBelonging) {
      if (!form.ownerName.trim()) e.ownerName = "اسم صاحب الشيء مطلوب";
    } else {
      if (!form.fullName.trim()) e.fullName = "الاسم مطلوب";
      if (!form.age || Number(form.age) < 1 || Number(form.age) > 120)
        e.age = "العمر غير صحيح";
      if (!form.province.trim()) e.province = "السكن مطلوب";
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const now = Date.now();

      const updates: Record<string, unknown> = {
        type: form.type,
        currentPillar: form.currentPillar.trim(),
        description: form.description.trim(),
        priority: form.priority,
        updatedAt: now,
      };

      if (isBelonging) {
        updates.belongingType = form.belongingType;
        updates.ownerName = form.ownerName.trim();
        if (form.ownerPhone.trim()) {
          updates.ownerPhone = form.ownerPhone.trim();
        }
        updates.fullName = form.ownerName.trim();
      } else {
        updates.fullName = form.fullName.trim();
        updates.age = Number(form.age);
        updates.gender = form.gender;
        updates.province = form.province.trim();
        updates.healthStatus = form.healthStatus;
      }

      const success = await updateCase(caseData.id, updates as Partial<Case>);

      if (!success) {
        throw new Error("فشل التحديث");
      }

      const updatedCase: Case = { ...caseData, ...updates } as Case;
      await saveCaseLocal(updatedCase);

      await addAuditLog({
        id: generateId("log"),
        action: "update_case",
        by: caseData.reportedBy,
        byName: caseData.reportedByName,
        at: now,
        target: caseData.id,
        details: { caseNumber: caseData.caseNumber },
      });

      toast.success("تم تحديث الحالة");
      onSave(updatedCase);
    } catch (err) {
      console.error(err);
      toast.error("فشل التحديث");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell onClose={onClose} borderColor={C.gold}>
      <ModalHeader
        icon={<Edit3 size={22} style={{ color: C.gold }} />}
        title={isBelonging ? "تعديل المفقودات" : "تعديل الحالة"}
        onClose={onClose}
      />

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
      >
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => setForm({ ...form, type: "lost" })}
            style={{
              flex: 1,
              padding: "0.7rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.85rem",
              border:
                form.type === "lost"
                  ? `2px solid ${C.danger}`
                  : `2px solid ${C.border}`,
              backgroundColor:
                form.type === "lost" ? "rgba(220, 38, 38, 0.15)" : "transparent",
              color: form.type === "lost" ? C.danger : C.textSecondary,
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            فقدان
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...form, type: "found" })}
            style={{
              flex: 1,
              padding: "0.7rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.85rem",
              border:
                form.type === "found"
                  ? `2px solid ${C.success}`
                  : `2px solid ${C.border}`,
              backgroundColor:
                form.type === "found"
                  ? "rgba(16, 185, 129, 0.15)"
                  : "transparent",
              color: form.type === "found" ? C.success : C.textSecondary,
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            عثور
          </button>
        </div>

        {isBelonging && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(80px, 1fr))",
              gap: "0.4rem",
            }}
          >
            {BELONGING_TYPES.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => setForm({ ...form, belongingType: b.key })}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.25rem",
                  padding: "0.55rem 0.3rem",
                  borderRadius: "8px",
                  fontWeight: "700",
                  fontSize: "0.68rem",
                  cursor: "pointer",
                  border:
                    form.belongingType === b.key
                      ? `2px solid ${C.info}`
                      : `2px solid ${C.border}`,
                  backgroundColor:
                    form.belongingType === b.key
                      ? "rgba(59, 130, 246, 0.15)"
                      : "transparent",
                  color:
                    form.belongingType === b.key ? C.info : C.textSecondary,
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                <span
                  style={{
                    color: form.belongingType === b.key ? C.info : C.gold,
                  }}
                >
                  {b.icon}
                </span>
                <span>{b.label}</span>
              </button>
            ))}
          </div>
        )}

        {!isBelonging && (
          <>
            <Field label="الاسم الكامل" error={errors.fullName} required>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                style={inputStyle}
              />
            </Field>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.65rem",
              }}
            >
              <Field label="العمر" error={errors.age} required>
                <input
                  type="number"
                  inputMode="numeric"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  style={inputStyle}
                  dir="ltr"
                />
              </Field>

              <Field label="الجنس">
                <select
                  value={form.gender}
                  onChange={(e) =>
                    setForm({ ...form, gender: e.target.value as Gender })
                  }
                  style={inputStyle}
                >
                  <option value="male">ذكر</option>
                  <option value="female">أنثى</option>
                </select>
              </Field>
            </div>

            <Field label="السكن" error={errors.province} required>
              <input
                type="text"
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
                style={inputStyle}
              />
            </Field>

            <Field label="الحالة الصحية">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: "0.4rem",
                }}
              >
                {HEALTH_OPTIONS.map((h) => (
                  <button
                    key={h.key}
                    type="button"
                    onClick={() => setForm({ ...form, healthStatus: h.key })}
                    style={{
                      padding: "0.6rem 0.3rem",
                      borderRadius: "8px",
                      fontWeight: "800",
                      fontSize: "0.68rem",
                      cursor: "pointer",
                      border:
                        form.healthStatus === h.key
                          ? `2px solid ${h.color}`
                          : `2px solid ${C.border}`,
                      backgroundColor:
                        form.healthStatus === h.key ? h.bg : "transparent",
                      color:
                        form.healthStatus === h.key ? h.color : C.textSecondary,
                      fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                    }}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </Field>
          </>
        )}

        {isBelonging && (
          <>
            <Field label="اسم صاحب الشيء" error={errors.ownerName} required>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                style={inputStyle}
              />
            </Field>

            <Field label="هاتف المالك - اختياري">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={form.ownerPhone}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ownerPhone: e.target.value.replace(/\D/g, ""),
                  })
                }
                dir="ltr"
                style={inputStyle}
              />
            </Field>
          </>
        )}

        <Field label="المكان / الموقع - اختياري">
          <input
            type="text"
            value={form.currentPillar}
            onChange={(e) =>
              setForm({ ...form, currentPillar: e.target.value })
            }
            placeholder="مثال: عمود 1129 - عند البوابة"
            style={inputStyle}
          />
        </Field>

        <Field label="الوصف - اختياري">
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
            style={{ ...inputStyle, resize: "vertical", minHeight: "80px" }}
          />
        </Field>

        <Field label="الأولوية">
          <select
            value={form.priority}
            onChange={(e) =>
              setForm({ ...form, priority: e.target.value as CasePriority })
            }
            style={inputStyle}
          >
            <option value="normal">عادي</option>
            <option value="urgent">عاجل</option>
          </select>
        </Field>

        <ModalButtons
          onCancel={onClose}
          submitLabel="حفظ التعديلات"
          saving={saving}
          variant="gold"
        />
      </form>
    </ModalShell>
  );
}

// ═══════════════════════════════════════════
// مكونات مساعدة
// ═══════════════════════════════════════════

function ModalShell({
  children,
  onClose,
  borderColor,
}: {
  children: React.ReactNode;
  onClose: () => void;
  borderColor: string;
}) {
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
          border: `2px solid ${borderColor}`,
          borderRadius: "16px",
          padding: "1.5rem",
          width: "100%",
          maxWidth: "480px",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
          margin: "auto",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function ModalHeader({
  icon,
  title,
  onClose,
}: {
  icon: React.ReactNode;
  title: string;
  onClose: () => void;
}) {
  return (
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
        {icon}
        {title}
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
  );
}

function ModalButtons({
  onCancel,
  submitLabel,
  saving,
  variant,
}: {
  onCancel: () => void;
  submitLabel: string;
  saving: boolean;
  variant: "success" | "gold";
}) {
  const isSuccess = variant === "success";

  return (
    <div style={{ display: "flex", gap: "0.65rem", marginTop: "0.5rem" }}>
      <button
        type="button"
        onClick={onCancel}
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
        disabled={saving}
        style={{
          flex: 2,
          padding: "0.85rem",
          borderRadius: "10px",
          fontWeight: "800",
          fontSize: "0.95rem",
          border: "none",
          background: isSuccess
            ? `linear-gradient(135deg, ${C.success} 0%, #059669 100%)`
            : `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
          color: isSuccess ? "#FFFFFF" : "#0A1420",
          cursor: saving ? "not-allowed" : "pointer",
          opacity: saving ? 0.6 : 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.5rem",
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        }}
      >
        {saving ? (
          <span>جارٍ الحفظ...</span>
        ) : (
          <>
            <Save size={18} />
            <span>{submitLabel}</span>
          </>
        )}
      </button>
    </div>
  );
}

function Field({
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
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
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

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "12px",
        padding: "1rem",
        marginBottom: "1rem",
      }}
    >
      <h3
        style={{
          fontSize: "0.92rem",
          fontWeight: "800",
          color: C.textPrimary,
          margin: 0,
          marginBottom: "0.85rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
        }}
      >
        <span style={{ color: C.gold }}>{icon}</span>
        {title}
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {children}
      </div>
    </div>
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
          fontSize: "0.75rem",
        }}
      >
        <span style={{ color: C.gold }}>{icon}</span>
        {label}
      </span>
      <span
        style={{
          color: C.textPrimary,
          fontWeight: "700",
          fontSize: "0.82rem",
          fontFamily: mono ? "monospace" : "inherit",
          textAlign: "left",
        }}
        dir={mono ? "ltr" : "rtl"}
      >
        {value}
      </span>
    </div>
  );
}

function getBelongingLabel(type?: BelongingType): string {
  const found = BELONGING_TYPES.find((b) => b.key === type);
  return found?.label || "شيء غير محدد";
}

function getHealthLabel(status?: string): string {
  switch (status) {
    case "good":
      return "سليم";
    case "injured":
      return "مصاب";
    case "critical":
      return "حالة حرجة";
    case "unknown":
      return "غير معروفة";
    default:
      return "غير محددة";
  }
}