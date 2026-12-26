import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { useUnreadChatCount } from "../../hooks/useUnreadChatCount";
import NotificationBell from "../common/NotificationBell";
import toast from "react-hot-toast";
import {
  Home,
  MapPin,
  Search,
  LogOut,
  ChevronRight,
  ClipboardList,
  Sun,
  Moon,
  BookOpen,
  MessageCircle,
} from "lucide-react";

const C = {
  bgDark: "var(--bg-dark)",
  bgSecondary: "var(--bg-secondary)",
  bgCard: "var(--bg-card)",
  gold: "var(--gold)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  borderLight: "var(--border-light)",
  goldSoft: "var(--gold-soft)",
  danger: "var(--danger)",
};

interface AgentLayoutProps {
  children: ReactNode;
  showBack?: boolean;
  hideBottomNav?: boolean;
}

function CircularLogo({ src, alt }: { src: string; alt: string }) {
  return (
    <div
      style={{
        width: "clamp(52px, 5vw, 90px)",
        height: "clamp(52px, 5vw, 90px)",
        flexShrink: 0,
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `2px solid ${C.gold}`,
          boxShadow: `0 0 14px rgba(201, 162, 39, 0.3)`,
          zIndex: 2,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "50%",
          overflow: "hidden",
          backgroundColor: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <img
          src={src}
          alt={alt}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
            borderRadius: "50%",
          }}
        />
      </div>
    </div>
  );
}

export default function AgentLayout({
  children,
  showBack = false,
  hideBottomNav = false,
}: AgentLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const unreadChat = useUnreadChatCount();

  // ⚡ حالة صلاحية الموقع
  const [locationStatus, setLocationStatus] = useState<
    "granted" | "denied" | "loading"
  >("loading");

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationStatus("denied");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      () => setLocationStatus("granted"),
      () => setLocationStatus("denied"),
      { enableHighAccuracy: true, timeout: 10000 }
    );

    // ⚡ مراقبة تغيير الصلاحية
    if (navigator.permissions) {
      navigator.permissions.query({ name: "geolocation" }).then((result) => {
        result.onchange = () => {
          if (result.state === "granted") {
            navigator.geolocation.getCurrentPosition(
              () => setLocationStatus("granted"),
              () => {},
              { enableHighAccuracy: true }
            );
          }
        };
      });
    }
  }, []);

  const handleLogout = async () => {
    if (!confirm("هل أنت متأكد من تسجيل الخروج؟")) return;
    await logout();
    toast.success("تم تسجيل الخروج");
    navigate("/login");
  };

  const navItems = [
    { path: "/agent", icon: Home, label: "الرئيسية" },
    { path: "/agent/all-cases", icon: BookOpen, label: "السجل" },
    { path: "/agent/my-cases", icon: ClipboardList, label: "بلاغاتي" },
    { path: "/agent/chat", icon: MessageCircle, label: "الدردشة", isChat: true },
    { path: "/agent/location", icon: MapPin, label: "موقعي" },
  ];

  // ⚡ إذا ما عنده صلاحية موقع، نعرض شاشة المنع (بدون أي محتوى)
  const renderContent = () => {
    if (locationStatus === "loading") {
      return (
        <div style={{ textAlign: "center", padding: "3rem 1rem", color: C.textMuted }}>
          <p style={{ fontSize: "1.1rem", fontWeight: "700" }}>
            جارٍ التحقق من صلاحية الموقع...
          </p>
        </div>
      );
    }

    if (locationStatus === "denied") {
      return (
        <div
          style={{
            backgroundColor: C.bgCard,
            border: `2px solid ${C.danger}`,
            borderRadius: "12px",
            padding: "2rem 1.5rem",
            textAlign: "center",
            marginTop: "2rem",
          }}
        >
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>📍</div>
          <h2 style={{ color: C.danger, fontWeight: "800", marginBottom: "0.75rem" }}>
            صلاحية الموقع مطلوبة
          </h2>
          <p
            style={{
              color: C.textSecondary,
              lineHeight: "1.7",
              marginBottom: "1.5rem",
              fontSize: "0.9rem",
            }}
          >
            هذا التطبيق يحتاج صلاحية الموقع (GPS) عشان يعرف غرفة السيطرة موقعك في الميدان.
            <br />
            <strong>يرجى السماح بالوصول للموقع من إعدادات المتصفح، وبعدها أعد فتح التطبيق.</strong>
          </p>
          <button
            onClick={() => {
              navigator.geolocation.getCurrentPosition(
                () => setLocationStatus("granted"),
                () => setLocationStatus("denied"),
                { enableHighAccuracy: true, timeout: 10000 }
              );
            }}
            style={{
              padding: "0.85rem 2rem",
              borderRadius: "10px",
              border: "none",
              background: `linear-gradient(135deg, ${C.gold} 0%, #8B6914 100%)`,
              color: "#0A1420",
              fontWeight: "800",
              fontSize: "0.95rem",
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            🔄 المحاولة مرة أخرى
          </button>
        </div>
      );
    }

    return children;
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: C.bgDark,
        display: "flex",
        flexDirection: "column",
        fontFamily: "'IBM Plex Sans Arabic', 'Cairo', sans-serif",
        direction: "rtl",
        paddingBottom: hideBottomNav ? 0 : "70px",
        transition: "background-color 0.3s ease",
      }}
    >
      <header
        style={{
          backgroundColor: C.bgSecondary,
          borderBottom: `1px solid ${C.border}`,
          position: "sticky",
          top: 0,
          zIndex: 50,
          transition: "background-color 0.3s ease",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "clamp(52px, 5vw, 90px) 1fr clamp(52px, 5vw, 90px)",
            alignItems: "center",
            gap: "clamp(0.5rem, 1.5vw, 1.5rem)",
            padding: "clamp(0.6rem, 1.5vw, 1rem) clamp(0.75rem, 2vw, 2rem)",
            maxWidth: "1600px",
            margin: "0 auto",
          }}
        >
          <CircularLogo src="/mustaq-logo.png" alt="مشتاق" />

          <div style={{ textAlign: "center", minWidth: 0, width: "100%" }}>
            <h1
              style={{
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                fontSize: "clamp(0.95rem, 1.8vw, 2.2rem)",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
                lineHeight: "1.3",
                letterSpacing: "-0.02em",
              }}
            >
              مركز المفقودين — الإسكندرية
            </h1>

            <p
              style={{
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                fontSize: "clamp(0.75rem, 1.2vw, 1.5rem)",
                fontWeight: "700",
                color: C.gold,
                margin: "0.2rem 0 0.35rem 0",
                lineHeight: "1.35",
                letterSpacing: "-0.01em",
              }}
            >
              نظام إدارة وتسجيل الحالات المفقودة والعثور
            </p>

            <div
              style={{
                display: "inline-block",
                padding: "0.15rem clamp(0.6rem, 1.2vw, 1.2rem)",
                border: `1px solid ${C.gold}`,
                borderRadius: "999px",
                backgroundColor: "rgba(201, 162, 39, 0.05)",
              }}
            >
              <p
                style={{
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  fontSize: "clamp(0.6rem, 0.95vw, 1.1rem)",
                  fontWeight: "600",
                  color: C.goldSoft,
                  margin: 0,
                  lineHeight: "1.4",
                  letterSpacing: "0.01em",
                }}
              >
                المنظومة الإلكترونية المركزية
              </p>
            </div>
          </div>

          <CircularLogo src="/karbala-1129-logo.png" alt="1129" />
        </div>

        {user && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0.4rem clamp(0.75rem, 2vw, 2rem)",
              backgroundColor: C.bgDark,
              borderTop: `1px solid ${C.borderLight}`,
              fontSize: "clamp(0.7rem, 0.85vw, 0.9rem)",
              gap: "0.5rem",
              maxWidth: "1600px",
              margin: "0 auto",
              width: "100%",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              {showBack && (
                <button
                  onClick={() => navigate(-1)}
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    backgroundColor: C.bgCard,
                    border: `1px solid ${C.border}`,
                    color: C.gold,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                  }}
                  aria-label="رجوع"
                >
                  <ChevronRight size={14} />
                </button>
              )}
              <span style={{ color: C.textSecondary }}>
                👤 <strong style={{ color: C.gold }}>{user.name}</strong>
              </span>
              <span style={{ color: C.textMuted }} dir="ltr">
                [{user.code}]
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <NotificationBell />

              <button
                onClick={toggleTheme}
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "6px",
                  backgroundColor: C.bgCard,
                  border: `1px solid ${C.border}`,
                  color: C.gold,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              </button>

              <button
                onClick={handleLogout}
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "6px",
                  backgroundColor: "rgba(220, 38, 38, 0.12)",
                  border: "1px solid rgba(220, 38, 38, 0.3)",
                  color: C.danger,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        )}
      </header>

      <main
        style={{
          flex: 1,
          padding: "clamp(1rem, 2vw, 2rem) clamp(0.75rem, 2vw, 2rem)",
          width: "100%",
          maxWidth: "1100px",
          margin: "0 auto",
        }}
      >
        {renderContent()}
      </main>

      {!hideBottomNav && (
        <nav
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: C.bgSecondary,
            borderTop: `1px solid ${C.border}`,
            display: "flex",
            justifyContent: "space-around",
            padding: "0.4rem 0",
            zIndex: 50,
            paddingBottom: "calc(0.4rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {navItems.map((item) => {
            const isActive =
              item.path === "/agent"
                ? location.pathname === "/agent"
                : location.pathname.startsWith(item.path);
            const Icon = item.icon;

            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.15rem",
                  padding: "0.4rem 0.4rem",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: isActive ? C.gold : C.textMuted,
                  fontSize: "clamp(0.55rem, 0.75vw, 0.75rem)",
                  fontWeight: isActive ? "bold" : "normal",
                  minWidth: "56px",
                  transition: "color 0.2s",
                }}
              >
                <div style={{ position: "relative" }}>
                  <Icon size={20} />
                  {item.isChat && unreadChat > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        top: "-6px",
                        right: "-10px",
                        backgroundColor: C.danger,
                        color: "#fff",
                        borderRadius: "50%",
                        padding: "1px 5px",
                        fontSize: "0.6rem",
                        fontWeight: "bold",
                        minWidth: "16px",
                        textAlign: "center",
                        lineHeight: "1.2",
                      }}
                    >
                      {unreadChat}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}