import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import AgentLayout from "../../components/agent/AgentLayout";
import {
  AlertCircle,
  Search,
  MapPin,
  ClipboardList,
  ChevronLeft,
  User,
  BookOpen,
} from "lucide-react";

const C = {
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
  gold: "var(--gold)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  success: "var(--success)",
  danger: "var(--danger)",
  info: "var(--info)",
  warning: "var(--warning)",
};

export default function AgentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const menuItems = [
    {
      icon: AlertCircle,
      title: "تسجيل حالة جديدة",
      subtitle: "بلاغ فقدان أو عثور",
      iconColor: C.danger,
      onClick: () => navigate("/agent/report"),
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

  return (
    <AgentLayout>
      {/* بطاقة الترحيب */}
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.border}`,
          borderRadius: "12px",
          padding: "1.15rem",
          marginBottom: "1.15rem",
          transition: "background-color 0.3s ease, border-color 0.3s ease",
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
              backgroundColor: "rgba(201, 162, 39, 0.15)",
              border: `2px solid ${C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: C.gold,
            }}
          >
            <User size={26} />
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

      {/* قائمة الإجراءات */}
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

      {/* ملاحظة */}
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
    </AgentLayout>
  );
}