import { type ReactNode, useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { useUnreadChatCount } from "../../hooks/useUnreadChatCount"; // ⚡ استيراد الـ Hook
import OnlineStatus from "../common/OnlineStatus";
import NotificationBell from "../common/NotificationBell";
import toast from "react-hot-toast";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  Map,
  Settings,
  LogOut,
  Sun,
  Moon,
  ChevronLeft,
  Route,
  MessageCircle,
} from "lucide-react";

const C = {
  bgDark: "var(--bg-dark)",
  bgSecondary: "var(--bg-secondary)",
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
  gold: "var(--gold)",
  goldLight: "var(--gold-light)",
  goldSoft: "var(--gold-soft)",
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

interface AdminLayoutProps {
  children: ReactNode;
  showBack?: boolean;
}

function CircularLogo({
  src,
  alt,
  size = 52,
}: {
  src: string;
  alt: string;
  size?: number;
}) {
  return (
    <div
      style={{
        width: `clamp(${size - 10}px, 5vw, ${size + 15}px)`,
        height: `clamp(${size - 10}px, 5vw, ${size + 15}px)`,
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

export default function AdminLayout({
  children,
  showBack = false,
}: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // ⚡ عدد الرسائل غير المقروءة
  const unreadChat = useUnreadChatCount();

  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = async () => {
    if (!confirm("هل أنت متأكد من تسجيل الخروج؟")) return;
    await logout();
    toast.success("تم تسجيل الخروج");
    navigate("/login");
  };

  const navItems = [
    { path: "/admin", icon: LayoutDashboard, label: "الإحصائيات", exact: true },
    { path: "/admin/agents", icon: Users, label: "العناصر" },
    { path: "/admin/cases", icon: ClipboardList, label: "الحالات" },
    { path: "/admin/chat", icon: MessageCircle, label: "الدردشة", isChat: true },
    { path: "/admin/map", icon: Map, label: "الخريطة" },
    { path: "/admin/route-recorder", icon: Route, label: "مسجّل المسار" },
    { path: "/admin/settings", icon: Settings, label: "الإعدادات" },
  ];

  const isActive = (path: string, exact?: boolean) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  const renderBottomNav = () => {
    if (!isMobile) return null;

    return (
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
          const active = isActive(item.path, item.exact);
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
                padding: "0.4rem 0.5rem",
                background: "none",
                border: "none",
                cursor: "pointer",
                color: active ? C.gold : C.textMuted,
                fontSize: "0.6rem",
                fontWeight: active ? "bold" : "normal",
                minWidth: "58px",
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
    );
  };

  const renderSidebar = () => {
    if (isMobile) return null;

    return (
      <aside
        style={{
          width: "240px",
          backgroundColor: C.bgSecondary,
          borderLeft: `1px solid ${C.border}`,
          display: "flex",
          flexDirection: "column",
          position: "fixed",
          top: 0,
          bottom: 0,
          right: 0,
          zIndex: 40,
          transition: "background-color 0.3s ease",
        }}
      >
        <div
          style={{
            padding: "1.25rem 1rem",
            borderBottom: `1px solid ${C.border}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <CircularLogo src="/mustaq-logo.png" alt="مشتاق" size={52} />
            <CircularLogo src="/karbala-1129-logo.png" alt="1129" size={52} />
          </div>
          <div style={{ textAlign: "center" }}>
            <h2
              style={{
                fontSize: "0.9rem",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
                marginBottom: "0.15rem",
              }}
            >
              لوحة السيطرة
            </h2>
            <p
              style={{
                fontSize: "0.65rem",
                color: C.gold,
                margin: 0,
                fontWeight: "700",
              }}
            >
              مفرزة عمود 1129
            </p>
          </div>
        </div>

        {user && (
          <div
            style={{
              padding: "0.75rem 1rem",
              borderBottom: `1px solid ${C.borderLight}`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                marginBottom: "0.4rem",
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  backgroundColor: "rgba(201, 162, 39, 0.15)",
                  border: `1px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1rem",
                }}
              >
                👨‍💼
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: "800",
                    color: C.textPrimary,
                    margin: 0,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {user.name}
                </p>
                <p
                  style={{
                    fontSize: "0.6rem",
                    color: C.textMuted,
                    margin: 0,
                  }}
                >
                  مدير العمليات
                </p>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <div style={{ flex: 1 }}>
                <OnlineStatus />
              </div>
              <NotificationBell />
            </div>
          </div>
        )}

        <nav
          style={{
            flex: 1,
            padding: "0.75rem 0.5rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
            overflowY: "auto",
          }}
        >
          {navItems.map((item) => {
            const active = isActive(item.path, item.exact);
            const Icon = item.icon;

            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  padding: "0.7rem 0.85rem",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  backgroundColor: active
                    ? "rgba(201, 162, 39, 0.15)"
                    : "transparent",
                  color: active ? C.gold : C.textSecondary,
                  fontSize: "0.85rem",
                  fontWeight: active ? "800" : "600",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  textAlign: "right",
                  transition: "background-color 0.15s",
                  borderRight: active
                    ? `3px solid ${C.gold}`
                    : "3px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor =
                      "rgba(201, 162, 39, 0.08)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.isChat && unreadChat > 0 && (
                  <span
                    style={{
                      backgroundColor: C.danger,
                      color: "#fff",
                      borderRadius: "50%",
                      padding: "2px 7px",
                      fontSize: "0.65rem",
                      fontWeight: "bold",
                      marginRight: "auto",
                      minWidth: "20px",
                      textAlign: "center",
                    }}
                  >
                    {unreadChat}
                  </span>
                )}
                {active && !item.isChat && (
                  <ChevronLeft size={14} style={{ marginRight: "auto" }} />
                )}
              </button>
            );
          })}
        </nav>

        <div
          style={{
            padding: "0.75rem",
            borderTop: `1px solid ${C.border}`,
            display: "flex",
            gap: "0.4rem",
          }}
        >
          <button
            onClick={toggleTheme}
            style={{
              flex: 1,
              height: "38px",
              borderRadius: "8px",
              backgroundColor: C.bgCard,
              border: `1px solid ${C.border}`,
              color: C.gold,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
              fontSize: "0.75rem",
              fontWeight: "700",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
            title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === "dark" ? "نهاري" : "ليلي"}</span>
          </button>
          <button
            onClick={handleLogout}
            style={{
              flex: 1,
              height: "38px",
              borderRadius: "8px",
              backgroundColor: "rgba(220, 38, 38, 0.12)",
              border: "1px solid rgba(220, 38, 38, 0.3)",
              color: C.danger,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
              fontSize: "0.75rem",
              fontWeight: "700",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
            title="تسجيل الخروج"
          >
            <LogOut size={16} />
            <span>خروج</span>
          </button>
        </div>
      </aside>
    );
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: C.bgDark,
        display: "flex",
        fontFamily: "'IBM Plex Sans Arabic', 'Cairo', sans-serif",
        direction: "rtl",
        transition: "background-color 0.3s ease",
      }}
    >
      {renderSidebar()}

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          marginRight: isMobile ? 0 : "240px",
          paddingBottom: isMobile ? "70px" : 0,
          transition: "margin-right 0.3s ease",
        }}
      >
        {isMobile && (
          <header
            style={{
              backgroundColor: C.bgSecondary,
              borderBottom: `1px solid ${C.border}`,
              position: "sticky",
              top: 0,
              zIndex: 30,
              transition: "background-color 0.3s ease",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "48px 1fr 48px",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.6rem 0.75rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <CircularLogo src="/mustaq-logo.png" alt="مشتاق" size={48} />
              </div>

              <div style={{ textAlign: "center", minWidth: 0 }}>
                <h1
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: "800",
                    color: C.textPrimary,
                    margin: 0,
                    lineHeight: "1.3",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  لوحة السيطرة
                </h1>
                <p
                  style={{
                    fontSize: "0.6rem",
                    color: C.gold,
                    margin: 0,
                    marginTop: "0.1rem",
                    fontWeight: "700",
                  }}
                >
                  مفرزة عمود 1129
                </p>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <CircularLogo src="/karbala-1129-logo.png" alt="1129" size={48} />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.4rem 0.75rem",
                backgroundColor: C.bgDark,
                borderTop: `1px solid ${C.borderLight}`,
                gap: "0.4rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {showBack && (
                  <button
                    onClick={() => navigate(-1)}
                    style={{
                      width: "26px",
                      height: "26px",
                      borderRadius: "6px",
                      backgroundColor: C.bgCard,
                      border: `1px solid ${C.border}`,
                      color: C.gold,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      padding: 0,
                      flexShrink: 0,
                    }}
                    aria-label="رجوع"
                  >
                    ←
                  </button>
                )}
                <span
                  style={{
                    color: C.textSecondary,
                    fontSize: "0.7rem",
                    fontWeight: "600",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  👤 {user?.name}
                </span>
              </div>

              <div style={{ display: "flex", gap: "0.4rem", flexShrink: 0 }}>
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
                  aria-label={
                    theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"
                  }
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
                  aria-label="تسجيل الخروج"
                >
                  <LogOut size={14} />
                </button>
              </div>
            </div>
          </header>
        )}

        <main
          style={{
            flex: 1,
            padding: isMobile
              ? "1rem 0.75rem"
              : "clamp(1.5rem, 2vw, 2.5rem) clamp(1.5rem, 2vw, 2.5rem)",
            width: "100%",
          }}
        >
          {children}
        </main>
      </div>

      {renderBottomNav()}
    </div>
  );
}