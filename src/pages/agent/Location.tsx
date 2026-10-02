import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import AgentLayout from "../../components/agent/AgentLayout";
import toast from "react-hot-toast";
import { addAuditLog, generateId } from "../../services/firestore";
import { saveLocationLocal } from "../../offline/db";
import { queueUserStatus } from "../../offline/sync";
import {
  MapPin,
  Send,
  RefreshCw,
  X,
  CheckCircle2,
  AlertCircle,
  Building,
  Navigation,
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

export default function Location() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [pillar, setPillar] = useState("");
  const [note, setNote] = useState("");

  const [lastSentAt, setLastSentAt] = useState<number | null>(null);

  const getLocation = () => {
    if (!navigator.geolocation) {
      toast.error("GPS غير مدعوم في جهازك");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setAccuracy(pos.coords.accuracy);
        setLoading(false);
        toast.success("تم تحديد موقعك");
      },
      (err) => {
        console.warn("GPS error:", err.message);
        toast.error("لم نتمكن من الحصول على موقعك");
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error("يجب تسجيل الدخول أولاً");
      return;
    }

    if (!coords) {
      toast.error("الموقع غير محدد. اضغط على 'تحديد الموقع'");
      return;
    }

    if (!pillar.trim()) {
      toast.error("يرجى إدخال رقم العمود");
      return;
    }

    setSubmitting(true);

    try {
      const now = Date.now();

      const locationData = {
        lat: coords.lat,
        lng: coords.lng,
        pillar: Number(pillar),
        note: note.trim() || undefined,
        at: now,
      };

      await saveLocationLocal(user.code, locationData);
      await queueUserStatus(user.code, "online", locationData);

      await addAuditLog({
        id: generateId("log"),
        action: "login",
        by: user.code,
        byName: user.name,
        at: now,
        target: `pillar_${pillar}`,
        details: {
          type: "location_sent",
          lat: coords.lat,
          lng: coords.lng,
          pillar: Number(pillar),
          note: note.trim() || undefined,
        },
      });

      setLastSentAt(now);
      toast.success("تم إرسال الموقع بنجاح");

      setPillar("");
      setNote("");
    } catch (err) {
      console.error("Submit error:", err);
      toast.error("حدث خطأ أثناء الإرسال");
    } finally {
      setSubmitting(false);
    }
  };

  const getTimeAgo = (timestamp: number): string => {
    const diff = Date.now() - timestamp;
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return "الآن";
    const min = Math.floor(sec / 60);
    if (min < 60) return `قبل ${min} دقيقة`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `قبل ${hr} ساعة`;
    return new Date(timestamp).toLocaleString("ar-IQ");
  };

  return (
    <AgentLayout showBack>
      {/* العنوان */}
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.border}`,
          borderRadius: "12px",
          padding: "1rem",
          marginBottom: "1rem",
        }}
      >
        <h2
          style={{
            fontSize: "1.15rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.35rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <MapPin size={22} style={{ color: C.gold }} />
          إرسال موقعي
        </h2>
        <p
          style={{
            fontSize: "0.75rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          سيتم إرسال إشارة موقعك إلى غرفة السيطرة
        </p>
      </div>

      {/* بطاقة الموقع */}
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${coords ? C.success : C.border}`,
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
            marginBottom: "0.75rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            {coords ? (
              <CheckCircle2 size={22} style={{ color: C.success }} />
            ) : (
              <AlertCircle size={22} style={{ color: C.warning }} />
            )}
            <span
              style={{
                fontSize: "0.95rem",
                fontWeight: "800",
                color: coords ? C.success : C.warning,
              }}
            >
              {loading
                ? "جارٍ تحديد الموقع..."
                : coords
                ? "تم تحديد موقعك"
                : "الموقع غير محدد"}
            </span>
          </div>

          {coords && (
            <button
              type="button"
              onClick={getLocation}
              disabled={loading}
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "8px",
                backgroundColor: "rgba(201, 162, 39, 0.15)",
                border: `2px solid ${C.border}`,
                color: C.gold,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                opacity: loading ? 0.6 : 1,
              }}
              aria-label="تحديث الموقع"
              title="تحديث الموقع"
            >
              <RefreshCw
                size={18}
                style={{
                  animation: loading ? "spin 1s linear infinite" : "none",
                }}
              />
            </button>
          )}
        </div>

        {coords && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.65rem",
            }}
          >
            <div
              style={{
                backgroundColor: C.bgSecondary,
                border: `1px solid ${C.borderLight}`,
                borderRadius: "8px",
                padding: "0.6rem",
                textAlign: "center",
              }}
            >
              <p
                style={{
                  fontSize: "0.65rem",
                  color: C.textMuted,
                  margin: 0,
                  marginBottom: "0.15rem",
                  fontWeight: "600",
                }}
              >
                خط العرض
              </p>
              <p
                style={{
                  fontSize: "0.85rem",
                  fontWeight: "800",
                  color: C.textPrimary,
                  margin: 0,
                }}
                dir="ltr"
              >
                {coords.lat.toFixed(6)}
              </p>
            </div>
            <div
              style={{
                backgroundColor: C.bgSecondary,
                border: `1px solid ${C.borderLight}`,
                borderRadius: "8px",
                padding: "0.6rem",
                textAlign: "center",
              }}
            >
              <p
                style={{
                  fontSize: "0.65rem",
                  color: C.textMuted,
                  margin: 0,
                  marginBottom: "0.15rem",
                  fontWeight: "600",
                }}
              >
                خط الطول
              </p>
              <p
                style={{
                  fontSize: "0.85rem",
                  fontWeight: "800",
                  color: C.textPrimary,
                  margin: 0,
                }}
                dir="ltr"
              >
                {coords.lng.toFixed(6)}
              </p>
            </div>
          </div>
        )}

        {!coords && !loading && (
          <button
            type="button"
            onClick={getLocation}
            style={{
              width: "100%",
              padding: "0.85rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.95rem",
              border: `2px solid ${C.gold}`,
              backgroundColor: "rgba(201, 162, 39, 0.1)",
              color: C.gold,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              marginTop: "0.5rem",
            }}
          >
            <Navigation size={20} />
            تحديد الموقع الآن
          </button>
        )}

        {accuracy && (
          <p
            style={{
              fontSize: "0.7rem",
              color: C.textMuted,
              margin: "0.6rem 0 0 0",
              fontWeight: "600",
              textAlign: "center",
            }}
          >
            دقة الموقع: ± {Math.round(accuracy)} متر
          </p>
        )}
      </div>

      {/* النموذج */}
      <form onSubmit={handleSubmit}>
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
            <Building size={18} style={{ color: C.gold }} />
            معلومات الموقع
          </h3>

          <div style={{ marginBottom: "0.85rem" }}>
            <label
              style={{
                display: "block",
                fontSize: "0.8rem",
                fontWeight: "700",
                color: C.textSecondary,
                marginBottom: "0.4rem",
              }}
            >
              رقم العمود <span style={{ color: C.danger }}>*</span>
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={pillar}
              onChange={(e) => setPillar(e.target.value)}
              placeholder="مثال: 1129"
              dir="ltr"
              style={{
                width: "100%",
                backgroundColor: C.bgInput,
                border: `2px solid ${C.border}`,
                borderRadius: "10px",
                padding: "0.75rem",
                color: C.textPrimary,
                fontSize: "1.1rem",
                fontWeight: "800",
                textAlign: "center",
                letterSpacing: "0.1em",
                outline: "none",
                boxSizing: "border-box",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            />
          </div>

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
              ملاحظة (اختياري)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثال: عند مدخل الحسينية"
              style={{
                width: "100%",
                backgroundColor: C.bgInput,
                border: `2px solid ${C.border}`,
                borderRadius: "10px",
                padding: "0.75rem",
                color: C.textPrimary,
                fontSize: "0.95rem",
                fontWeight: "600",
                outline: "none",
                boxSizing: "border-box",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.65rem" }}>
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
            disabled={submitting || !coords}
            style={{
              flex: 2,
              padding: "0.9rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "1rem",
              border: "none",
              background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
              color: "#0A1420",
              cursor: submitting || !coords ? "not-allowed" : "pointer",
              opacity: submitting || !coords ? 0.6 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              boxShadow: "0 4px 16px rgba(201, 162, 39, 0.4)",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            {submitting ? (
              <span>جارٍ الإرسال...</span>
            ) : (
              <>
                <Send size={20} />
                <span>إرسال الموقع</span>
              </>
            )}
          </button>
        </div>
      </form>

      {lastSentAt && (
        <div
          style={{
            marginTop: "1rem",
            backgroundColor: "rgba(16, 185, 129, 0.1)",
            border: `2px solid ${C.success}`,
            borderRadius: "10px",
            padding: "0.75rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <CheckCircle2 size={18} style={{ color: C.success }} />
          <p
            style={{
              fontSize: "0.78rem",
              color: C.success,
              margin: 0,
              fontWeight: "700",
            }}
          >
            آخر إرسال: {getTimeAgo(lastSentAt)}
          </p>
        </div>
      )}

      <div
        style={{
          marginTop: "1rem",
          padding: "0.75rem",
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
          سيتم إرسال إشارة الموقع كل 5 دقائق تلقائياً أثناء استخدام التطبيق.
        </p>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </AgentLayout>
  );
}