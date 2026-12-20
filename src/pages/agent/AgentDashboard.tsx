import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import AgentLayout from "../../components/agent/AgentLayout";
import {
  AlertCircle,
  Search,
  MapPin,
  ClipboardList,
  ChevronLeft,
  BookOpen,
  Clock,
  ScanFace,
} from "lucide-react";
import { useState, useEffect } from "react";
import FaceMatchModal from "../../components/common/FaceMatchModal";
import { subscribeToCases } from "../../services/firestore";
import type { Case } from "../../types";

const C = {
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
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

export default function AgentDashboard() {
    // ⚡ طلب صلاحية الموقع فوراً عند فتح التطبيق
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          console.log("✅ تم منح صلاحية الموقع:", pos.coords.latitude, pos.coords.longitude);
        },
        (err) => {
          console.warn("⚠️ صلاحية الموقع:", err.message);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  }, []);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [, setTick] = useState(0);

  const [isFaceMatchOpen, setIsFaceMatchOpen] = useState(false);
  const [allCases, setAllCases] = useState<Case[]>([]);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToCases((cases) => {
      setAllCases(cases);
    });
    return () => unsubscribe();
  }, []);

  const menuItems = [
    {
      icon: AlertCircle,
      title: "تسجيل حالة جديدة",
      subtitle: "بلاغ فقدان أو عثور",
      iconColor: C.danger,
      onClick: () => navigate("/agent/report"),
    },
    {
      icon: ScanFace,
      title: "المطابقة الذكية",
      subtitle: "التقط صورة وطابقها مع الحالات",
      iconColor: C.gold,
      onClick: () => setIsFaceMatchOpen(true),
    },
    {
      icon: Search,
      title: "البحث في الحالات",
      subtitle: "ابحث بالاسم، العمر، أو رقم الحالة",
      iconColor: C.info,
      onClick: () => navigate("/agent/search"),
    },
    {
      icon: MapPin,
      title: "إرسال موقعي",
      subtitle: "حدّد نقطة في الميدان",
      iconColor: C.gold,
      onClick: () => navigate("/agent/location"),
    },
    {
      icon: ClipboardList,
      title: "بلاغاتي",
      subtitle: "الحالات التي سجلتها",
      iconColor: C.success,
      onClick: () => navigate("/agent/my-cases"),
    },
    {
      icon: BookOpen,
      title: "سجل الحالات",
      subtitle: "كل الحالات المسجلة في المفرزة",
      iconColor: C.warning,
      onClick: () => navigate("/agent/all-cases"),
    },
  ];

  const isOnline =
    user?.status === "online" &&
    user?.lastSeenAt &&
    Date.now() - user.lastSeenAt < ONLINE_TIMEOUT_MS;

  // ⚡ حساب الوقت التراكمي (من أول دخول) + وقت الجلسة الحالية
  const liveAccumulatedSeconds = (() => {
    const accumulated = user?.accumulatedSeconds || 0;
    if (!isOnline || !user?.currentSessionStart) {
      return accumulated;
    }
    const current = Math.floor((Date.now() - user.currentSessionStart) / 1000);
    return accumulated + current;
  })();

  // ⚡ حساب وقت الجلسة الواحدة (يعد من الصفر كل دخول)
  const liveSessionSeconds = (() => {
    if (!isOnline || !user?.currentSessionStart) {
      return 0;
    }
    return Math.floor((Date.now() - user.currentSessionStart) / 1000);
  })();

  const accTime = secondsToHMS(liveAccumulatedSeconds);
  const sessTime = secondsToHMS(liveSessionSeconds);

  return (
    <AgentLayout>
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${isOnline ? "#10B981" : C.border}`,
          borderRadius: "12px",
          padding: "1.15rem",
          marginBottom: "1.15rem",
          boxShadow: isOnline ? "0 0 16px rgba(16, 185, 129, 0.15)" : "none",
          transition: "all 0.3s ease",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.85rem",
            marginBottom: "1rem",
          }}
        >
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "12px",
              backgroundColor: isOnline
                ? "rgba(16, 185, 129, 0.15)"
                : "rgba(201, 162, 39, 0.15)",
              border: `2px solid ${isOnline ? "#10B981" : C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.5rem",
            }}
          >
            {isOnline ? "😀" : "👤"}
          </div>
          <div style={{ flex: 1 }}>
            <p
              style={{
                fontSize: "0.78rem",
                color: C.textSecondary,
                margin: 0,
                marginBottom: "0.15rem",
              }}
            >
              أهلاً وسهلاً
            </p>
            <h2
              style={{
                fontSize: "1.15rem",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
              }}
            >
              {user?.name || "عنصر ميداني"}
            </h2>
          </div>
        </div>

        <div
          style={{
            height: "1px",
            backgroundColor: C.border,
            margin: "0.85rem 0",
          }}
        />

        {/* ⚡ الوقت التراكمي (لا يصفر) */}
        <div
          style={{
            backgroundColor: isOnline
              ? "rgba(16, 185, 129, 0.08)"
              : "rgba(201, 162, 39, 0.05)",
            border: `1px solid ${
              isOnline ? "rgba(16, 185, 129, 0.3)" : C.borderLight
            }`,
            borderRadius: "10px",
            padding: "0.85rem",
            marginBottom: "0.5rem",
            textAlign: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.35rem",
              marginBottom: "0.25rem",
            }}
          >
            <Clock size={14} style={{ color: isOnline ? C.success : C.gold }} />
            <span
              style={{
                fontSize: "0.7rem",
                color: C.textMuted,
                fontWeight: "700",
              }}
            >
              الوقت التراكمي في الخدمة
            </span>
          </div>
          <p
            style={{
              fontSize: "1.85rem",
              fontWeight: "800",
              color: isOnline ? C.success : C.textPrimary,
              margin: 0,
              fontFamily: "monospace",
              letterSpacing: "0.05em",
              direction: "ltr",
            }}
          >
            {String(accTime.hours).padStart(2, "0")}:
            {String(accTime.minutes).padStart(2, "0")}:
            {String(accTime.seconds).padStart(2, "0")}
          </p>
        </div>

        {/* ⚡ وقت الجلسة الحالية (يصفر عند الخروج) */}
        <div
          style={{
            backgroundColor: isOnline
              ? "rgba(59, 130, 246, 0.08)"
              : "rgba(100, 116, 139, 0.05)",
            border: `1px solid ${
              isOnline ? "rgba(59, 130, 246, 0.3)" : C.borderLight
            }`,
            borderRadius: "10px",
            padding: "0.85rem",
            marginBottom: "0.85rem",
            textAlign: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.35rem",
              marginBottom: "0.25rem",
            }}
          >
            <Clock size={14} style={{ color: isOnline ? C.info : C.textMuted }} />
            <span
              style={{
                fontSize: "0.7rem",
                color: C.textMuted,
                fontWeight: "700",
              }}
            >
              وقت الجلسة الحالية
            </span>
          </div>
          <p
            style={{
              fontSize: "1.5rem",
              fontWeight: "800",
              color: isOnline ? C.info : C.textPrimary,
              margin: 0,
              fontFamily: "monospace",
              letterSpacing: "0.05em",
              direction: "ltr",
            }}
          >
            {String(sessTime.hours).padStart(2, "0")}:
            {String(sessTime.minutes).padStart(2, "0")}:
            {String(sessTime.seconds).padStart(2, "0")}
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.85rem",
          }}
        >
          <div>
            <p
              style={{
                fontSize: "0.72rem",
                color: C.textSecondary,
                margin: 0,
                marginBottom: "0.25rem",
              }}
            >
              رمز العنصر
            </p>
            <p
              style={{
                fontSize: "1.25rem",
                fontWeight: "800",
                color: C.gold,
                margin: 0,
                letterSpacing: "0.12em",
              }}
              dir="ltr"
            >
              {user?.code}
            </p>
          </div>
          <div>
            <p
              style={{
                fontSize: "0.72rem",
                color: C.textSecondary,
                margin: 0,
                marginBottom: "0.25rem",
              }}
            >
              رقم الموبايل
            </p>
            <p
              style={{
                fontSize: "0.95rem",
                fontWeight: "800",
                color: C.gold,
                margin: 0,
              }}
              dir="ltr"
            >
              {user?.phone}
            </p>
          </div>
        </div>
      </div>

      <div
        style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
      >
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              onClick={item.onClick}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "1rem",
                backgroundColor: C.bgCard,
                border: `2px solid ${C.border}`,
                borderRadius: "12px",
                padding: "1rem 1.15rem",
                cursor: "pointer",
                textAlign: "right",
                transition: "background-color 0.15s, border-color 0.3s ease",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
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
                  width: "46px",
                  height: "46px",
                  borderRadius: "12px",
                  backgroundColor: "rgba(201, 162, 39, 0.12)",
                  border: `2px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: item.iconColor,
                  flexShrink: 0,
                }}
              >
                <Icon size={22} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <h3
                  style={{
                    fontSize: "1rem",
                    fontWeight: "800",
                    color: C.textPrimary,
                    margin: 0,
                    marginBottom: "0.2rem",
                  }}
                >
                  {item.title}
                </h3>
                <p
                  style={{
                    fontSize: "0.78rem",
                    color: C.textSecondary,
                    margin: 0,
                    lineHeight: "1.4",
                  }}
                >
                  {item.subtitle}
                </p>
              </div>

              <ChevronLeft
                size={20}
                style={{ color: C.textMuted, flexShrink: 0 }}
              />
            </button>
          );
        })}
      </div>

      <div
        style={{
          marginTop: "1.15rem",
          padding: "0.85rem",
          backgroundColor: "rgba(201, 162, 39, 0.08)",
          border: `1px solid ${C.border}`,
          borderRadius: "10px",
          display: "flex",
          alignItems: "flex-start",
          gap: "0.6rem",
        }}
      >
        <div
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            backgroundColor: C.gold,
            marginTop: "0.4rem",
            flexShrink: 0,
          }}
        />
        <p
          style={{
            fontSize: "0.75rem",
            color: C.textSecondary,
            margin: 0,
            lineHeight: "1.6",
          }}
        >
          تأكد من إبقاء التطبيق مفتوحاً ليتم تتبع موقعك تلقائياً. سيتم إرسال
          إشارة الموقع كل 5 دقائق إلى غرفة السيطرة.
        </p>
      </div>

      <FaceMatchModal
        isOpen={isFaceMatchOpen}
        onClose={() => setIsFaceMatchOpen(false)}
        allCases={allCases}
      />
    </AgentLayout>
  );
}