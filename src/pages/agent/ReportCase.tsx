import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import AgentLayout from "../../components/agent/AgentLayout";
import toast from "react-hot-toast";
import imageCompression from "browser-image-compression";
import {
  generateId,
  incrementCaseCounter,
  generateCaseNumber,
  getAllUsers,
} from "../../services/firestore";
import {
  createNotification,
  buildCaseCreatedNotification,
} from "../../services/notifications";
import { saveCaseLocal } from "../../offline/db";
import { queueCaseCreate } from "../../offline/sync";
import type {
  Case,
  CaseType,
  CaseCategory,
  BelongingType,
  BelongingItem,
  Gender,
  HealthStatus,
  CasePriority,
} from "../../types";
import {
  AlertCircle,
  Search,
  User,
  MapPin,
  Activity,
  Save,
  X,
  Navigation,
  CheckCircle2,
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
  Plus,
  Trash2,
  Camera,
  Upload,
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

export const BELONGING_TYPES: {
  key: BelongingType;
  label: string;
  icon: React.ReactNode;
  emoji: string;
}[] = [
  { key: "mobile", label: "موبايل", icon: <Smartphone size={20} />, emoji: "📱" },
  { key: "bag", label: "حقيبة", icon: <Briefcase size={20} />, emoji: "💼" },
  { key: "id_card", label: "هوية", icon: <CreditCard size={20} />, emoji: "🪪" },
  { key: "wallet", label: "محفظة", icon: <Wallet size={20} />, emoji: "👛" },
  { key: "keys", label: "مفاتيح", icon: <Key size={20} />, emoji: "🔑" },
  { key: "glasses", label: "نظارة", icon: <Glasses size={20} />, emoji: "👓" },
  { key: "watch", label: "ساعة", icon: <Watch size={20} />, emoji: "⌚" },
  { key: "documents", label: "وثائق", icon: <FileCheck size={20} />, emoji: "📄" },
  { key: "clothes", label: "ملابس", icon: <Shirt size={20} />, emoji: "👕" },
  { key: "other", label: "أخرى", icon: <Box size={20} />, emoji: "📦" },
];

export function getBelongingEmoji(type: BelongingType): string {
  return BELONGING_TYPES.find((b) => b.key === type)?.emoji || "📦";
}

export function getBelongingLabel(type: BelongingType): string {
  return BELONGING_TYPES.find((b) => b.key === type)?.label || "أخرى";
}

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

export default function ReportCase() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gettingLocation, setGettingLocation] = useState(false);

  const [category, setCategory] = useState<CaseCategory>("person");

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);

  const [form, setForm] = useState({
    type: "lost" as CaseType,
    fullName: "",
    age: "",
    gender: "male" as Gender,
    province: "",
    healthStatus: "good" as HealthStatus,
    ownerName: "",
    ownerPhone: "",
    currentPillar: "",
    description: "",
    priority: "normal" as CasePriority,
  });

  const [belongings, setBelongings] = useState<BelongingItem[]>([
    { id: generateId("bi"), type: "mobile", description: "" },
  ]);

  const [errors, setErrors] = useState<Record<string, string>>({});

  const processImage = async (file: File | string) => {
    setIsCompressing(true);
    try {
      let fileToCompress: File;
      if (typeof file === "string") {
        const res = await fetch(file);
        const blob = await res.blob();
        fileToCompress = new File([blob], "capture.jpg", { type: "image/jpeg" });
      } else {
        fileToCompress = file;
      }

      const options = {
        maxSizeMB: 0.2,
        maxWidthOrHeight: 600,
        useWebWorker: false, // ⚡ تم إيقافها لتجنب التعليق
      };

      const compressedFile = await imageCompression(fileToCompress, options);
      
      const reader = new FileReader();
      reader.onload = (e) => {
        setPhotoDataUrl(e.target?.result as string);
        setIsCompressing(false);
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      console.error(error);
      toast.error("فشل في معالجة الصورة");
      setIsCompressing(false);
    }
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast.error("الكاميرا غير مدعومة في هذا المتصفح. استخدم الرفع من الاستديو.");
      return;
    }

    try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraOn(true);
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      if (err.name === 'NotAllowedError') {
        toast.error("تم رفض صلاحية الكاميرا. يرجى السماح بها من إعدادات المتصفح.");
      } else if (err.name === 'NotFoundError') {
        toast.error("لا توجد كاميرا متاحة.");
      } else {
        toast.error("لا يمكن الوصول للكاميرا. تأكد من استخدام HTTPS.");
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  };

  const capturePhoto = async () => {
    if (videoRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL("image/jpeg");
        stopCamera();
        await processImage(dataUrl);
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processImage(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const getLocation = async () => {
    if (!navigator.geolocation) {
      toast.error("GPS غير مدعوم");
      return;
    }
    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGettingLocation(false);
        toast.success("تم تحديد موقعك");
      },
      () => {
        toast.error("لم نتمكن من الحصول على موقعك");
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const updateField = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) {
      setErrors((e) => {
        const copy = { ...e };
        delete copy[field];
        return copy;
      });
    }
  };

  const addBelonging = () => {
    setBelongings((prev) => [
      ...prev,
      { id: generateId("bi"), type: "other", description: "" },
    ]);
  };

  const removeBelonging = (id: string) => {
    setBelongings((prev) => prev.filter((b) => b.id !== id));
  };

  const updateBelonging = (
    id: string,
    field: keyof BelongingItem,
    value: string
  ) => {
    setBelongings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, [field]: value } : b))
    );
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};

    if (category === "person") {
      if (!form.fullName.trim()) e.fullName = "الاسم مطلوب";
      if (!form.age || Number(form.age) < 1 || Number(form.age) > 120)
        e.age = "العمر غير صحيح";
      if (!form.gender) e.gender = "الجنس مطلوب";
      if (!form.province.trim()) e.province = "السكن مطلوب";
    } else {
      if (!form.ownerName.trim()) e.ownerName = "اسم صاحب الشيء مطلوب";

      if (belongings.length === 0) {
        e.belongings = "أضف شيئاً واحداً على الأقل";
      } else {
        const hasEmptyDesc = belongings.some((b) => !b.description.trim());
        if (hasEmptyDesc) {
          e.belongings = "يرجى وصف كل شيء";
        }
      }
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast.error("يرجى إكمال الحقول الإجبارية");
      return;
    }
    if (!user) {
      toast.error("يجب تسجيل الدخول أولاً");
      return;
    }

    setSubmitting(true);
    try {
      const counter = await incrementCaseCounter();
      const caseNumber = generateCaseNumber(counter);

      const newCase: Case = {
        id: generateId("case"),
        caseNumber,
        category,
        type: form.type,
        priority: form.priority,
        currentPillar: form.currentPillar.trim(),
        occurredAt: Date.now(),
        description: form.description.trim(),
        reportedBy: user.code,
        reportedByName: user.name,
        reportedByEmployeeId: user.employeeId,
        reportedAt: Date.now(),
        reportedLocation: {
          lat: location?.lat || 0,
          lng: location?.lng || 0,
          pillar: 0,
        },
        status: "active",
        updatedAt: Date.now(),
        photoDataUrl: photoDataUrl || undefined,
      };

      if (category === "person") {
        newCase.fullName = form.fullName.trim();
        newCase.age = Number(form.age);
        newCase.gender = form.gender;
        newCase.province = form.province.trim();
        newCase.healthStatus = form.healthStatus;
      } else {
        newCase.ownerName = form.ownerName.trim();
        newCase.ownerPhone = form.ownerPhone.trim();
        newCase.fullName = form.ownerName.trim();

        newCase.belongings = belongings
          .filter((b) => b.description.trim())
          .map((b) => ({
            id: b.id,
            type: b.type,
            description: b.description.trim(),
          }));

        if (newCase.belongings.length > 0) {
          newCase.belongingType = newCase.belongings[0].type;
        }
      }

      await saveCaseLocal(newCase);
      await queueCaseCreate(newCase);

      try {
        const allUsers = await getAllUsers();

        const caseTitle =
          newCase.category === "person"
            ? newCase.fullName || "بدون اسم"
            : newCase.ownerName || "مفقودات";

        await createNotification(
          buildCaseCreatedNotification({
            toUserId: "admin",
            fromUserId: user.code,
            fromUserName: user.name,
            caseId: newCase.id,
            caseNumber: newCase.caseNumber,
            caseTitle,
            category: newCase.category,
            type: newCase.type,
            priority: newCase.priority,
          })
        );

        const otherAgents = allUsers.filter(
          (u) =>
            u.role === "agent" &&
            u.active !== false &&
            u.code !== user.code
        );

        for (const agent of otherAgents) {
          await createNotification(
            buildCaseCreatedNotification({
              toUserId: agent.code,
              fromUserId: user.code,
              fromUserName: user.name,
              caseId: newCase.id,
              caseNumber: newCase.caseNumber,
              caseTitle,
              category: newCase.category,
              type: newCase.type,
              priority: newCase.priority,
            })
          );
        }
      } catch (notifErr) {
        console.warn("Failed to send notifications:", notifErr);
      }

      toast.success(`تم تسجيل الحالة: ${caseNumber}`);
      setTimeout(() => navigate("/agent"), 800);
    } catch (err) {
      console.error("Submit error:", err);
      toast.error("حدث خطأ أثناء الحفظ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AgentLayout showBack>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", gap: "0.65rem", marginBottom: "1rem" }}>
          <button
            type="button"
            onClick={() => setCategory("person")}
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              padding: "1rem",
              borderRadius: "12px",
              fontWeight: "800",
              fontSize: "0.95rem",
              cursor: "pointer",
              border:
                category === "person"
                  ? `2px solid ${C.gold}`
                  : `2px solid ${C.border}`,
              backgroundColor:
                category === "person" ? "rgba(201, 162, 39, 0.15)" : C.bgCard,
              color: category === "person" ? C.gold : C.textSecondary,
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <User size={22} />
            <span>شخص</span>
          </button>
          <button
            type="button"
            onClick={() => setCategory("belonging")}
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              padding: "1rem",
              borderRadius: "12px",
              fontWeight: "800",
              fontSize: "0.95rem",
              cursor: "pointer",
              border:
                category === "belonging"
                  ? `2px solid ${C.info}`
                  : `2px solid ${C.border}`,
              backgroundColor:
                category === "belonging"
                  ? "rgba(59, 130, 246, 0.15)"
                  : C.bgCard,
              color: category === "belonging" ? C.info : C.textSecondary,
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Package size={22} />
            <span>مفقودات</span>
          </button>
        </div>

        <Section title="صورة الحالة" icon={<Camera size={20} />}>
          {!photoDataUrl && !isCameraOn && (
            <div style={{ display: "flex", gap: "0.65rem" }}>
              <button
                type="button"
                onClick={startCamera}
                style={{
                  flex: 1,
                  padding: "0.85rem",
                  borderRadius: "10px",
                  border: `2px dashed ${C.border}`,
                  backgroundColor: C.bgSecondary,
                  color: C.textPrimary,
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.4rem",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                }}
              >
                <Camera size={28} color={C.gold} />
                التقاط صورة
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  flex: 1,
                  padding: "0.85rem",
                  borderRadius: "10px",
                  border: `2px dashed ${C.border}`,
                  backgroundColor: C.bgSecondary,
                  color: C.textPrimary,
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.4rem",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                }}
              >
                <Upload size={28} color={C.gold} />
                رفع من الاستديو
              </button>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileUpload}
                style={{ display: "none" }}
              />
            </div>
          )}

          {isCameraOn && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                style={{ width: "100%", maxWidth: "300px", borderRadius: "12px", transform: "scaleX(-1)" }}
              />
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={capturePhoto}
                  style={{ padding: "0.6rem 1.5rem", borderRadius: "8px", background: C.success, color: "white", border: "none", cursor: "pointer", fontWeight: "bold" }}
                >
                  التقاط
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  style={{ padding: "0.6rem 1.5rem", borderRadius: "8px", background: C.danger, color: "white", border: "none", cursor: "pointer", fontWeight: "bold" }}
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {isCompressing && (
            <p style={{ textAlign: "center", color: C.gold, fontWeight: "bold" }}>جارٍ معالجة الصورة...</p>
          )}

          {photoDataUrl && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
              <div style={{ position: "relative" }}>
                <img
                  src={photoDataUrl}
                  alt="معاينة"
                  style={{ width: "120px", height: "120px", objectFit: "cover", borderRadius: "12px", border: `2px solid ${C.gold}` }}
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  style={{
                    position: "absolute",
                    top: "-8px",
                    left: "-8px",
                    background: C.danger,
                    border: "none",
                    borderRadius: "50%",
                    width: "24px",
                    height: "24px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    color: "white",
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
        </Section>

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
              fontSize: "0.9rem",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              marginBottom: "0.75rem",
            }}
          >
            نوع الحالة
          </h3>
          <div style={{ display: "flex", gap: "0.65rem" }}>
            <button
              type="button"
              onClick={() => updateField("type", "lost")}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                padding: "0.85rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.9rem",
                cursor: "pointer",
                border:
                  form.type === "lost"
                    ? `2px solid ${C.danger}`
                    : `2px solid ${C.border}`,
                backgroundColor:
                  form.type === "lost"
                    ? "rgba(220, 38, 38, 0.15)"
                    : C.bgSecondary,
                color: form.type === "lost" ? C.danger : C.textSecondary,
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <AlertCircle size={20} />
              <span>فقدان</span>
            </button>
            <button
              type="button"
              onClick={() => updateField("type", "found")}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                padding: "0.85rem",
                borderRadius: "10px",
                fontWeight: "800",
                fontSize: "0.9rem",
                cursor: "pointer",
                border:
                  form.type === "found"
                    ? `2px solid ${C.success}`
                    : `2px solid ${C.border}`,
                backgroundColor:
                  form.type === "found"
                    ? "rgba(16, 185, 129, 0.15)"
                    : C.bgSecondary,
                color: form.type === "found" ? C.success : C.textSecondary,
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <Search size={20} />
              <span>عثور</span>
            </button>
          </div>
        </div>

        {category === "person" && (
          <>
            <Section title="المعلومات الأساسية" icon={<User size={20} />}>
              <Field label="الاسم الكامل" error={errors.fullName} required>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  placeholder="مثال: محمد علي حسين"
                  style={inputStyle}
                />
              </Field>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "0.75rem",
                }}
              >
                <Field label="العمر" error={errors.age} required>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={form.age}
                    onChange={(e) => updateField("age", e.target.value)}
                    placeholder="35"
                    style={inputStyle}
                    dir="ltr"
                  />
                </Field>

                <Field label="الجنس" error={errors.gender} required>
                  <select
                    value={form.gender}
                    onChange={(e) => updateField("gender", e.target.value)}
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
                  onChange={(e) => updateField("province", e.target.value)}
                  placeholder="مثال: بغداد - الكرادة"
                  style={inputStyle}
                />
              </Field>
            </Section>

            <Section title="الحالة الصحية" icon={<Heart size={20} />}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: "0.5rem",
                }}
              >
                {HEALTH_OPTIONS.map((h) => (
                  <button
                    key={h.key}
                    type="button"
                    onClick={() => updateField("healthStatus", h.key)}
                    style={{
                      padding: "0.75rem 0.4rem",
                      borderRadius: "10px",
                      fontWeight: "800",
                      fontSize: "0.72rem",
                      cursor: "pointer",
                      border:
                        form.healthStatus === h.key
                          ? `2px solid ${h.color}`
                          : `2px solid ${C.border}`,
                      backgroundColor:
                        form.healthStatus === h.key ? h.bg : C.bgSecondary,
                      color:
                        form.healthStatus === h.key ? h.color : C.textSecondary,
                      fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                    }}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </Section>
          </>
        )}

        {category === "belonging" && (
          <>
            <Section title="بيانات المالك (للتحقق)" icon={<User size={20} />}>
              <div
                style={{
                  padding: "0.6rem 0.75rem",
                  borderRadius: "10px",
                  backgroundColor: "rgba(59, 130, 246, 0.08)",
                  border: `1px solid ${C.info}40`,
                  display: "flex",
                  gap: "0.5rem",
                  alignItems: "flex-start",
                }}
              >
                <CheckCircle2
                  size={16}
                  style={{ color: C.info, marginTop: "0.15rem", flexShrink: 0 }}
                />
                <p
                  style={{
                    fontSize: "0.7rem",
                    color: C.info,
                    margin: 0,
                    fontWeight: "700",
                    lineHeight: "1.5",
                  }}
                >
                  اسم المالك ورقم هاتفه وسيلة التحقق عند التسليم
                </p>
              </div>

              <Field label="اسم صاحب الأشياء" error={errors.ownerName} required>
                <input
                  type="text"
                  value={form.ownerName}
                  onChange={(e) => updateField("ownerName", e.target.value)}
                  placeholder="مثال: علي حسين محمد"
                  style={inputStyle}
                />
              </Field>

              <Field
                label="رقم موبايل المالك (11 رقم) - اختياري"
                error={errors.ownerPhone}
              >
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={form.ownerPhone}
                  onChange={(e) =>
                    updateField("ownerPhone", e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="07XXXXXXXXX"
                  dir="ltr"
                  style={inputStyle}
                />
              </Field>
            </Section>

            <div
              style={{
                backgroundColor: C.bgCard,
                border: `2px solid ${C.info}`,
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
                  <Package size={18} style={{ color: C.info }} />
                  الأشياء المفقودة ({belongings.length})
                </h3>

                <button
                  type="button"
                  onClick={addBelonging}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.45rem 0.75rem",
                    borderRadius: "8px",
                    fontWeight: "700",
                    fontSize: "0.72rem",
                    border: `2px solid ${C.info}`,
                    backgroundColor: "rgba(59, 130, 246, 0.15)",
                    color: C.info,
                    cursor: "pointer",
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  }}
                >
                  <Plus size={14} />
                  إضافة شيء
                </button>
              </div>

              {errors.belongings && (
                <p
                  style={{
                    fontSize: "0.72rem",
                    color: C.danger,
                    margin: "0 0 0.5rem 0",
                    fontWeight: "700",
                  }}
                >
                  {errors.belongings}
                </p>
              )}

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                {belongings.map((b, idx) => (
                  <BelongingRow
                    key={b.id}
                    index={idx + 1}
                    belonging={b}
                    onChange={(field, value) =>
                      updateBelonging(b.id, field, value)
                    }
                    onRemove={() => removeBelonging(b.id)}
                    canRemove={belongings.length > 1}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        <Section title="المكان" icon={<MapPin size={20} />}>
          <Field label="المكان / الموقع - اختياري">
            <input
              type="text"
              value={form.currentPillar}
              onChange={(e) => updateField("currentPillar", e.target.value)}
              placeholder="مثال: عمود 1129 - عند البوابة الرئيسية"
              style={inputStyle}
            />
          </Field>

          <div
            style={{
              backgroundColor: C.bgSecondary,
              border: `1px solid ${C.border}`,
              borderRadius: "10px",
              padding: "0.75rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              {location ? (
                <CheckCircle2 size={18} style={{ color: C.success }} />
              ) : (
                <Navigation size={18} style={{ color: C.textMuted }} />
              )}
              <span
                style={{
                  fontSize: "0.75rem",
                  color: location ? C.success : C.textSecondary,
                  fontWeight: "700",
                }}
              >
                {location
                  ? "الموقع محدّد"
                  : gettingLocation
                  ? "جارٍ تحديد الموقع..."
                  : "GPS (اختياري)"}
              </span>
            </div>
            <button
              type="button"
              onClick={getLocation}
              disabled={gettingLocation}
              style={{
                padding: "0.4rem 0.75rem",
                borderRadius: "6px",
                fontSize: "0.72rem",
                fontWeight: "700",
                backgroundColor: "rgba(201, 162, 39, 0.15)",
                border: `1px solid ${C.border}`,
                color: C.gold,
                cursor: gettingLocation ? "not-allowed" : "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                opacity: gettingLocation ? 0.6 : 1,
              }}
            >
              {gettingLocation ? "..." : location ? "تحديث" : "تحديد"}
            </button>
          </div>
        </Section>

        <Section title="الوصف والملاحظات" icon={<Activity size={20} />}>
          <Field label="ملاحظات عامة - اختياري">
            <textarea
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder={
                category === "person"
                  ? "مثال: يرتدي قميص أزرق، لديه حقيبة سوداء..."
                  : "أي ملاحظات إضافية عن صاحب الأشياء..."
              }
              rows={3}
              style={{
                ...inputStyle,
                resize: "vertical",
                minHeight: "80px",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            />
          </Field>

          <Field label="الأولوية">
            <select
              value={form.priority}
              onChange={(e) => updateField("priority", e.target.value)}
              style={inputStyle}
            >
              <option value="normal">عادي</option>
              <option value="urgent">عاجل</option>
            </select>
          </Field>
        </Section>

        {user && (
          <div
            style={{
              backgroundColor: "rgba(201, 162, 39, 0.08)",
              border: `2px solid ${C.gold}`,
              borderRadius: "12px",
              padding: "0.75rem",
              marginBottom: "1rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <CheckCircle2 size={18} style={{ color: C.gold }} />
              <div>
                <p
                  style={{
                    fontSize: "0.65rem",
                    color: C.textMuted,
                    margin: 0,
                    fontWeight: "700",
                  }}
                >
                  سيتم تثبيت هذه الحالة برمز العنصر
                </p>
                <p
                  style={{
                    fontSize: "0.95rem",
                    fontWeight: "800",
                    color: C.gold,
                    margin: 0,
                    letterSpacing: "0.05em",
                  }}
                  dir="ltr"
                >
                  {user.employeeId || "EMP-???"}
                </p>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: "0.65rem", marginTop: "1rem" }}>
          <button
            type="button"
            onClick={() => navigate("/agent")}
            style={{
              flex: 1,
              padding: "0.9rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.95rem",
              border: `2px solid ${C.border}`,
              backgroundColor: C.bgCard,
              color: C.textSecondary,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <X size={20} />
            إلغاء
          </button>
          <button
            type="submit"
            disabled={submitting || isCompressing}
            style={{
              flex: 2,
              padding: "0.9rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "1rem",
              border: "none",
              background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
              color: "#0A1420",
              cursor: submitting || isCompressing ? "not-allowed" : "pointer",
              opacity: submitting || isCompressing ? 0.6 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              boxShadow: "0 4px 16px rgba(201, 162, 39, 0.4)",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            {submitting ? (
              <span>جارٍ الحفظ...</span>
            ) : (
              <>
                <Save size={20} />
                <span>حفظ الحالة</span>
              </>
            )}
          </button>
        </div>
      </form>
    </AgentLayout>
  );
}

function BelongingRow({
  index,
  belonging,
  onChange,
  onRemove,
  canRemove,
}: {
  index: number;
  belonging: BelongingItem;
  onChange: (field: keyof BelongingItem, value: string) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const [showTypes, setShowTypes] = useState(false);

  const currentType = BELONGING_TYPES.find((b) => b.key === belonging.type);

  return (
    <div
      style={{
        backgroundColor: C.bgSecondary,
        border: `1px solid ${C.border}`,
        borderRadius: "10px",
        padding: "0.85rem",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "0.6rem",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: "800",
            color: C.info,
            display: "flex",
            alignItems: "center",
            gap: "0.35rem",
          }}
        >
          <span
            style={{
              width: "20px",
              height: "20px",
              borderRadius: "50%",
              backgroundColor: "rgba(59, 130, 246, 0.2)",
              border: `1px solid ${C.info}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.65rem",
            }}
          >
            {index}
          </span>
          شيء #{index}
        </span>

        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "6px",
              border: `1px solid rgba(220, 38, 38, 0.3)`,
              backgroundColor: "rgba(220, 38, 38, 0.1)",
              color: C.danger,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
            }}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <label
        style={{
          display: "block",
          fontSize: "0.72rem",
          fontWeight: "700",
          color: C.textSecondary,
          marginBottom: "0.3rem",
        }}
      >
        النوع
      </label>
      <button
        type="button"
        onClick={() => setShowTypes(!showTypes)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0.6rem 0.75rem",
          borderRadius: "8px",
          border: `2px solid ${C.info}`,
          backgroundColor: "rgba(59, 130, 246, 0.08)",
          cursor: "pointer",
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          marginBottom: "0.5rem",
        }}
      >
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.85rem",
            fontWeight: "800",
            color: C.textPrimary,
          }}
        >
          <span style={{ fontSize: "1.1rem" }}>{currentType?.emoji}</span>
          {currentType?.label}
        </span>
        <span
          style={{
            fontSize: "0.65rem",
            color: C.info,
            fontWeight: "700",
          }}
        >
          {showTypes ? "إغلاق" : "تغيير"}
        </span>
      </button>

      {showTypes && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(75px, 1fr))",
            gap: "0.4rem",
            padding: "0.5rem",
            backgroundColor: C.bgCard,
            borderRadius: "8px",
            border: `1px solid ${C.border}`,
            marginBottom: "0.5rem",
          }}
        >
          {BELONGING_TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                onChange("type", t.key);
                setShowTypes(false);
              }}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "0.2rem",
                padding: "0.5rem 0.25rem",
                borderRadius: "8px",
                border:
                  belonging.type === t.key
                    ? `2px solid ${C.info}`
                    : `1px solid ${C.border}`,
                backgroundColor:
                  belonging.type === t.key
                    ? "rgba(59, 130, 246, 0.15)"
                    : "transparent",
                cursor: "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <span style={{ fontSize: "1.2rem" }}>{t.emoji}</span>
              <span
                style={{
                  fontSize: "0.62rem",
                  fontWeight: "700",
                  color:
                    belonging.type === t.key ? C.info : C.textSecondary,
                }}
              >
                {t.label}
              </span>
            </button>
          ))}
        </div>
      )}

      <label
        style={{
          display: "block",
          fontSize: "0.72rem",
          fontWeight: "700",
          color: C.textSecondary,
          marginBottom: "0.3rem",
        }}
      >
        وصف مختصر
      </label>
      <input
        type="text"
        value={belonging.description}
        onChange={(e) => onChange("description", e.target.value)}
        placeholder={
          belonging.type === "mobile"
            ? "مثال: Samsung A54 - أسود"
            : belonging.type === "id_card"
            ? "مثال: هوية عراقية - رقم 12345"
            : belonging.type === "watch"
            ? "مثال: ساعة يد - ذهبية"
            : "وصف مختصر..."
        }
        style={{
          width: "100%",
          backgroundColor: C.bgInput,
          border: `2px solid ${C.border}`,
          borderRadius: "8px",
          padding: "0.6rem",
          color: C.textPrimary,
          fontSize: "0.85rem",
          fontWeight: "600",
          outline: "none",
          boxSizing: "border-box",
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
        }}
      />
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
  fontWeight: "600",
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
          fontSize: "0.95rem",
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
      <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
        {children}
      </div>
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
            fontWeight: "600",
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}