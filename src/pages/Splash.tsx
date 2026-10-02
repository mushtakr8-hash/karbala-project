import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const C = {
  bgDark: "var(--bg-dark)",
  bgSecondary: "var(--bg-secondary)",
  gold: "var(--gold)",
  goldLight: "var(--gold-light)",
  textPrimary: "var(--text-primary)",
  textMuted: "var(--text-muted)",
};

function CircularLogo({ src, alt }: { src: string; alt: string }) {
  return (
    <div
      style={{
        width: "clamp(80px, 12vw, 140px)",
        height: "clamp(80px, 12vw, 140px)",
        flexShrink: 0,
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: "3px solid var(--gold)",
          boxShadow: "0 0 30px rgba(201, 162, 39, 0.5)",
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

export default function Splash() {
  const navigate = useNavigate();
  const { user, restoreSession } = useAuth();

  useEffect(() => {
    const init = async () => {
      await restoreSession();

      setTimeout(() => {
        if (user) {
          navigate(user.role === "admin" ? "/admin" : "/agent");
        } else {
          navigate("/login");
        }
      }, 2500);
    };

    init();
  }, [navigate, user, restoreSession]);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: C.bgDark,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        direction: "rtl",
        fontFamily: "'IBM Plex Sans Arabic', 'Cairo', sans-serif",
        padding: "1.5rem",
      }}
    >
      {/* خلفية معمار إسلامي */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "url('https://images.unsplash.com/photo-1591604129939-f1efa4d9f7fa?w=1600')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.12,
        }}
      />

      {/* طبقة تدرج */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(10,20,32,0.9) 0%, rgba(10,20,32,0.95) 50%, rgba(10,20,32,1) 100%)",
        }}
      />

      {/* المحتوى */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          textAlign: "center",
          maxWidth: "900px",
          width: "100%",
        }}
      >
        {/* الشعاران على الجانبين */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: "clamp(1rem, 3vw, 3rem)",
            marginBottom: "clamp(1.5rem, 3vw, 2.5rem)",
          }}
        >
          {/* شعار مشتاق */}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <CircularLogo src="/mustaq-logo.png" alt="مشتاق" />
          </div>

          {/* النص الأوسط */}
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                fontSize: "clamp(1.4rem, 3vw, 3rem)",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
                lineHeight: "1.3",
                letterSpacing: "-0.02em",
                textShadow: "0 0 30px rgba(201, 162, 39, 0.3)",
              }}
            >
              مركز المفقودين
            </h1>
            <h2
              style={{
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                fontSize: "clamp(1rem, 2vw, 2rem)",
                fontWeight: "700",
                color: C.gold,
                margin: "0.4rem 0 0 0",
                lineHeight: "1.3",
              }}
            >
              الإسكندرية
            </h2>
          </div>

          {/* شعار 1129 */}
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <CircularLogo src="/karbala-1129-logo.png" alt="1129" />
          </div>
        </div>

        {/* الفاصل */}
        <div
          style={{
            width: "60%",
            height: "2px",
            margin: "0 auto clamp(1rem, 2vw, 1.75rem) auto",
            background:
              "linear-gradient(90deg, transparent, var(--gold), transparent)",
          }}
        />

        {/* النظام */}
        <p
          style={{
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            fontSize: "clamp(0.85rem, 1.4vw, 1.35rem)",
            fontWeight: "700",
            color: C.textPrimary,
            margin: "0 0 0.5rem 0",
            lineHeight: "1.4",
          }}
        >
          نظام إدارة وتسجيل الحالات المفقودة والعثور
        </p>

        {/* الشارة */}
        <div
          style={{
            display: "inline-block",
            padding: "0.25rem 1rem",
            border: "1px solid var(--gold)",
            borderRadius: "999px",
            backgroundColor: "rgba(201, 162, 39, 0.08)",
            marginBottom: "clamp(1.5rem, 3vw, 2.5rem)",
          }}
        >
          <p
            style={{
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              fontSize: "clamp(0.7rem, 1vw, 0.95rem)",
              fontWeight: "600",
              color: C.goldLight,
              margin: 0,
            }}
          >
            المنظومة الإلكترونية المركزية
          </p>
        </div>

        {/* شريط التحميل */}
        <div
          style={{
            width: "clamp(200px, 40%, 320px)",
            height: "4px",
            backgroundColor: "var(--bg-secondary)",
            borderRadius: "2px",
            margin: "0 auto",
            overflow: "hidden",
            border: "1px solid var(--border)",
          }}
        >
          <div
            style={{
              height: "100%",
              width: "60%",
              background:
                "linear-gradient(90deg, var(--gold) 0%, var(--gold-light) 100%)",
              animation: "splash-pulse 1.5s ease-in-out infinite",
              borderRadius: "2px",
            }}
          />
        </div>

        <p
          style={{
            color: C.textMuted,
            fontSize: "clamp(0.7rem, 0.9vw, 0.85rem)",
            marginTop: "1rem",
            fontWeight: "600",
          }}
        >
          جارٍ التحضير...
        </p>
      </div>

      {/* الإصدار */}
      <div
        style={{
          position: "absolute",
          bottom: "1.5rem",
          left: 0,
          right: 0,
          textAlign: "center",
          color: C.textMuted,
          fontSize: "0.75rem",
        }}
      >
        الإصدار 1.0.0
      </div>

      <style>{`
        @keyframes splash-pulse {
          0%, 100% { opacity: 0.6; width: 40%; }
          50% { opacity: 1; width: 90%; }
        }
      `}</style>
    </div>
  );
}