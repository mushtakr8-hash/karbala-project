import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import toast from "react-hot-toast";
import { UserCog, Shield, Lock, Phone, User, ArrowLeft, Sun, Moon, Navigation } from "lucide-react";

type LoginMode = "agent" | "admin";

const C = {
  bgDark: "var(--bg-dark)",
  bgSecondary: "var(--bg-secondary)",
  bgCard: "var(--bg-card)",
  bgInput: "var(--bg-input)",
  gold: "var(--gold)",
  goldLight: "var(--gold-light)",
  goldSoft: "var(--gold-soft)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  success: "var(--success)",
  danger: "var(--danger)",
};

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

function requestGPSPermission(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("جهازك لا يدعم GPS"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              "إذن الموقع مرفوض. افتح إعدادات Chrome ← Site Settings ← Location ← Allow، ثم أعد تحميل الصفحة"
            )
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error("GPS مغلق. شغّل GPS من إعدادات الجهاز وأعد المحاولة"));
        } else {
          reject(new Error("انتهت مهلة تحديد الموقع. جرّب مرة ثانية"));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  });
}

export default function Login() {
  const navigate = useNavigate();
  const { loginAgent, loginAdmin, user, loading, error, clearError } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<LoginMode>("agent");
  const [agentCode, setAgentCode] = useState("");
  const [agentPhone, setAgentPhone] = useState("");
  const [adminCode, setAdminCode] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.role === "agent") navigate("/agent");
      else if (user.role === "admin") navigate("/admin");
    }
  }, [user, navigate]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const handleAgentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentCode.trim() || !agentPhone.trim()) {
      toast.error("أدخل الرمز ورقم الموبايل");
      return;
    }

    setGpsLoading(true);
    try {
      await requestGPSPermission();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "فشل GPS";
      toast.error(`⚠ ${msg}`, { duration: 8000 });
      setGpsLoading(false);
      return;
    }
    setGpsLoading(false);

    const success = await loginAgent(agentCode.trim(), agentPhone.trim());
    if (success) {
      toast.success("مرحباً بك");
      navigate("/agent");
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminCode.trim()) {
      toast.error("أدخل الرمز السري");
      return;
    }
    const success = await loginAdmin(adminCode.trim());
    if (success) {
      toast.success("مرحباً بك في لوحة السيطرة");
      navigate("/admin");
    }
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
        transition: "background-color 0.3s ease",
      }}
    >
      <header
        style={{
          backgroundColor: C.bgSecondary,
          borderBottom: `1px solid ${C.border}`,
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

          <div style={{ textAlign: "center", minWidth: 0 }}>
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

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            padding: "0.4rem clamp(0.75rem, 2vw, 2rem)",
            backgroundColor: C.bgDark,
            borderTop: `1px solid ${C.border}`,
            maxWidth: "1600px",
            margin: "0 auto",
            width: "100%",
            transition: "background-color 0.3s ease",
          }}
        >
          <button
            onClick={toggleTheme}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.35rem 0.85rem",
              borderRadius: "8px",
              backgroundColor: C.bgCard,
              border: `1px solid ${C.border}`,
              color: C.gold,
              cursor: "pointer",
              fontSize: "0.75rem",
              fontWeight: "700",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
            title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            <span>
              {theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
            </span>
          </button>
        </div>
      </header>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "clamp(1rem, 2vw, 2rem) clamp(0.75rem, 2vw, 2rem)",
        }}
      >
        <div style={{ width: "100%", maxWidth: "480px" }}>
          <div
            style={{
              backgroundColor: C.bgCard,
              border: `2px solid ${C.border}`,
              borderRadius: "12px",
              padding: "clamp(1rem, 1.5vw, 1.5rem)",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)",
              transition: "background-color 0.3s ease, border-color 0.3s ease",
            }}
          >
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                marginBottom: "1.25rem",
                padding: "0.3rem",
                backgroundColor: C.bgInput,
                borderRadius: "10px",
              }}
            >
              <button
                type="button"
                onClick={() => setMode("agent")}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.5rem",
                  padding: "0.75rem",
                  borderRadius: "8px",
                  fontWeight: "800",
                  fontSize: "0.9rem",
                  border: "none",
                  cursor: "pointer",
                  backgroundColor: mode === "agent" ? C.gold : "transparent",
                  color: mode === "agent" ? C.bgDark : C.textSecondary,
                  boxShadow:
                    mode === "agent"
                      ? "0 4px 16px rgba(201, 162, 39, 0.4)"
                      : "none",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  transition: "all 0.2s",
                }}
              >
                <UserCog size={20} />
                <span>عنصر ميداني</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("admin")}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.5rem",
                  padding: "0.75rem",
                  borderRadius: "8px",
                  fontWeight: "800",
                  fontSize: "0.9rem",
                  border: "none",
                  cursor: "pointer",
                  backgroundColor: mode === "admin" ? C.gold : "transparent",
                  color: mode === "admin" ? C.bgDark : C.textSecondary,
                  boxShadow:
                    mode === "admin"
                      ? "0 4px 16px rgba(201, 162, 39, 0.4)"
                      : "none",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  transition: "all 0.2s",
                }}
              >
                <Shield size={20} />
                <span>الإدارة</span>
              </button>
            </div>

            {mode === "agent" && (
              <form
                onSubmit={handleAgentLogin}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "1.1rem",
                }}
              >
                <div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      fontSize: "0.85rem",
                      fontWeight: "800",
                      color: C.textSecondary,
                      marginBottom: "0.55rem",
                    }}
                  >
                    <User size={18} style={{ color: C.gold }} />
                    رمز العنصر (4 أرقام)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={agentCode}
                    onChange={(e) =>
                      setAgentCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="0000"
                    dir="ltr"
                    style={{
                      width: "100%",
                      backgroundColor: C.bgInput,
                      border: `2px solid ${C.border}`,
                      borderRadius: "10px",
                      padding: "0.9rem",
                      color: C.textPrimary,
                      fontSize: "1.6rem",
                      fontWeight: "800",
                      textAlign: "center",
                      letterSpacing: "0.35em",
                      outline: "none",
                      boxSizing: "border-box",
                      transition: "background-color 0.3s ease, border-color 0.3s ease",
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      fontSize: "0.85rem",
                      fontWeight: "800",
                      color: C.textSecondary,
                      marginBottom: "0.55rem",
                    }}
                  >
                    <Phone size={18} style={{ color: C.gold }} />
                    رقم الموبايل (11 رقم)
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={agentPhone}
                    onChange={(e) =>
                      setAgentPhone(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="07XXXXXXXXX"
                    dir="ltr"
                    style={{
                      width: "100%",
                      backgroundColor: C.bgInput,
                      border: `2px solid ${C.border}`,
                      borderRadius: "10px",
                      padding: "0.9rem",
                      color: C.textPrimary,
                      fontSize: "1.2rem",
                      fontWeight: "800",
                      textAlign: "center",
                      letterSpacing: "0.15em",
                      outline: "none",
                      boxSizing: "border-box",
                      transition: "background-color 0.3s ease, border-color 0.3s ease",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "0.5rem",
                    padding: "0.65rem 0.75rem",
                    backgroundColor: "rgba(59, 130, 246, 0.08)",
                    border: `1px solid rgba(59, 130, 246, 0.3)`,
                    borderRadius: "10px",
                  }}
                >
                  <Navigation
                    size={16}
                    style={{
                      color: "var(--info)",
                      marginTop: "0.15rem",
                      flexShrink: 0,
                    }}
                  />
                  <p
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--info)",
                      margin: 0,
                      fontWeight: "700",
                      lineHeight: "1.5",
                    }}
                  >
                    عند تسجيل الدخول، سيُطلب منك السماح بالوصول للموقع.
                    <strong> لا يمكن الدخول بدون GPS.</strong>
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || gpsLoading}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                    width: "100%",
                    padding: "0.95rem",
                    marginTop: "0.35rem",
                    background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
                    color: "#0A1420",
                    fontWeight: "800",
                    fontSize: "1.05rem",
                    border: "none",
                    borderRadius: "10px",
                    cursor: loading || gpsLoading ? "not-allowed" : "pointer",
                    opacity: loading || gpsLoading ? 0.6 : 1,
                    boxShadow: "0 4px 16px rgba(201, 162, 39, 0.4)",
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  }}
                >
                  {gpsLoading ? (
                    <span>جارٍ التحقق من GPS...</span>
                  ) : loading ? (
                    <span>جارٍ الدخول...</span>
                  ) : (
                    <>
                      <span>تسجيل الدخول</span>
                      <ArrowLeft size={20} />
                    </>
                  )}
                </button>
              </form>
            )}

            {mode === "admin" && (
              <form
                onSubmit={handleAdminLogin}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "1.1rem",
                }}
              >
                <div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      fontSize: "0.85rem",
                      fontWeight: "800",
                      color: C.textSecondary,
                      marginBottom: "0.55rem",
                    }}
                  >
                    <Lock size={18} style={{ color: C.gold }} />
                    رمز الأمان السري
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={10}
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    placeholder="••••"
                    dir="ltr"
                    style={{
                      width: "100%",
                      backgroundColor: C.bgInput,
                      border: `2px solid ${C.border}`,
                      borderRadius: "10px",
                      padding: "0.9rem",
                      color: C.textPrimary,
                      fontSize: "1.6rem",
                      fontWeight: "800",
                      textAlign: "center",
                      letterSpacing: "0.35em",
                      outline: "none",
                      boxSizing: "border-box",
                      transition: "background-color 0.3s ease, border-color 0.3s ease",
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                    width: "100%",
                    padding: "0.95rem",
                    marginTop: "0.35rem",
                    background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
                    color: "#0A1420",
                    fontWeight: "800",
                    fontSize: "1.05rem",
                    border: "none",
                    borderRadius: "10px",
                    cursor: loading ? "not-allowed" : "pointer",
                    opacity: loading ? 0.6 : 1,
                    boxShadow: "0 4px 16px rgba(201, 162, 39, 0.4)",
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  }}
                >
                  {loading ? (
                    <span>جارٍ الدخول...</span>
                  ) : (
                    <>
                      <span>دخول الإدارة</span>
                      <ArrowLeft size={20} />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          <div style={{ textAlign: "center", marginTop: "1rem" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                fontSize: "0.72rem",
                color: C.textSecondary,
              }}
            >
              <div
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  backgroundColor: C.success,
                  boxShadow: `0 0 8px ${C.success}`,
                }}
              />
              <span>متصل بـ Firebase</span>
            </div>
            <p
              style={{
                fontSize: "0.72rem",
                marginTop: "0.4rem",
                color: C.textMuted,
              }}
            >
              الإصدار 1.0.0
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}