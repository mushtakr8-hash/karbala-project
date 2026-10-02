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
} from "lucide-react";

const COLORS = {
  bgCard: "#152436",
  bgCardHover: "#1A2C42",
  bgInput: "#0F1E2E",
  gold: "#C9A227",
  goldLight: "#D4AF37",
  textPrimary: "#F8FAFC",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
  border: "rgba(201, 162, 39, 0.2)",
  borderLight: "rgba(201, 162, 39, 0.1)",
  success: "#10B981",
  danger: "#DC2626",
  info: "#3B82F6",
};

export default function AgentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const menuItems = [
    {
      icon: AlertCircle,
      title: "تسجيل حالة جديدة",
      subtitle: "بلاغ فقدان أو عثور",
      iconColor: COLORS.danger,
      onClick: () => navigate("/agent/report"),
    },
    {
      icon: Search,
      title: "البحث في الحالات",
      subtitle: "ابحث بالاسم، العمر، أو رقم الحالة",
      iconColor: COLORS.info,
      onClick: () => navigate("/agent/search"),
    },
    {
      icon: MapPin,
      title: "إرسال موقعي",
      subtitle: "حدّد نقطة في الميدان",
      iconColor: COLORS.gold,
      onClick: () => navigate("/agent/location"),
    },
    {
      icon: ClipboardList,
      title: "بلاغاتي",
      subtitle: "الحالات التي سجلتها",
      iconColor: COLORS.success,
      onClick: () => navigate("/agent/my-cases"),
    },
  ];

  return (
    <AgentLayout>
      {/* بطاقة الترحيب */}
      <div
        style={{
          backgroundColor: COLORS.bgCard,
          border: `1px solid ${COLORS.border}`,
          borderRadius: "10px",
          padding: "1rem",
          marginBottom: "1rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            marginBottom: "0.875rem",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              backgroundColor: "rgba(201, 162, 39, 0.1)",
              border: `1px solid ${COLORS.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: COLORS.gold,
            }}
          >
            <User size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <p
              style={{
                fontSize: "0.7rem",
                color: COLORS.textMuted,
                margin: 0,
                marginBottom: "0.15rem",
              }}
            >
              أهلاً وسهلاً
            </p>
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: "bold",
                color: COLORS.textPrimary,
                margin: 0,
              }}
            >
              {user?.name || "عنصر ميداني"}
            </h2>
          </div>
        </div>

        {/* فاصل */}
        <div
          style={{
            height: "1px",
            backgroundColor: COLORS.borderLight,
            margin: "0.75rem 0",
          }}
        />

        {/* البيانات */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.75rem",
          }}
        >
          <div>
            <p
              style={{
                fontSize: "0.65rem",
                color: COLORS.textMuted,
                margin: 0,
                marginBottom: "0.2rem",
              }}
            >
              رمز العنصر
            </p>
            <p
              style={{
                fontSize: "1.1rem",
                fontWeight: "bold",
                color: COLORS.gold,
                margin: 0,
                letterSpacing: "0.1em",
              }}
              dir="ltr"
            >
              {user?.code}
            </p>
          </div>
          <div>
            <p
              style={{
                fontSize: "0.65rem",
                color: COLORS.textMuted,
                margin: 0,
                marginBottom: "0.2rem",
              }}
            >
              رقم الموبايل
            </p>
            <p
              style={{
                fontSize: "0.85rem",
                fontWeight: "bold",
                color: COLORS.gold,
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
        style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}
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
                gap: "0.875rem",
                backgroundColor: COLORS.bgCard,
                border: `1px solid ${COLORS.border}`,
                borderRadius: "10px",
                padding: "0.875rem 1rem",
                cursor: "pointer",
                textAlign: "right",
                transition: "background-color 0.15s",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                width: "100%",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = COLORS.bgCardHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = COLORS.bgCard;
              }}
            >
              {/* أيقونة */}
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  backgroundColor: "rgba(201, 162, 39, 0.08)",
                  border: `1px solid ${COLORS.borderLight}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: item.iconColor,
                  flexShrink: 0,
                }}
              >
                <Icon size={20} />
              </div>

              {/* النص */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3
                  style={{
                    fontSize: "0.9rem",
                    fontWeight: "bold",
                    color: COLORS.textPrimary,
                    margin: 0,
                    marginBottom: "0.15rem",
                  }}
                >
                  {item.title}
                </h3>
                <p
                  style={{
                    fontSize: "0.7rem",
                    color: COLORS.textMuted,
                    margin: 0,
                  }}
                >
                  {item.subtitle}
                </p>
              </div>

              {/* سهم */}
              <ChevronLeft
                size={18}
                style={{ color: COLORS.textMuted, flexShrink: 0 }}
              />
            </button>
          );
        })}
      </div>

      {/* ملاحظة */}
      <div
        style={{
          marginTop: "1rem",
          padding: "0.75rem",
          backgroundColor: "rgba(201, 162, 39, 0.05)",
          border: `1px solid ${COLORS.borderLight}`,
          borderRadius: "10px",
          display: "flex",
          alignItems: "flex-start",
          gap: "0.5rem",
        }}
      >
        <div
          style={{
            width: "6px",
            height: "6px",
            borderRadius: "50%",
            backgroundColor: COLORS.gold,
            marginTop: "0.4rem",
            flexShrink: 0,
          }}
        />
        <p
          style={{
            fontSize: "0.7rem",
            color: COLORS.textSecondary,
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