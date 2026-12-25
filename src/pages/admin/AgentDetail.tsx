import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { getUser, generateId, addAuditLog } from "../../services/firestore";
import {
  getUserLocal,
  saveUserLocal,
  getSessionsByAgent,
} from "../../offline/db";
import type { User, Permissions, Session } from "../../types";
import { DEFAULT_AGENT_PERMISSIONS } from "../../types";
import { db } from "../../firebase/config";
import {
  doc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  deleteDoc,
} from "firebase/firestore";
import toast from "react-hot-toast";
import {
  User as UserIcon,
  Phone,
  Hash,
  Clock,
  Activity,
  Shield,
  Save,
  AlertCircle,
  Calendar,
  Power,
  PowerOff,
  RotateCcw,
  Edit3,
  X,
  BadgeCheck,
  History,
  LogIn,
  LogOut,
  Timer,
  CheckCircle2,
  RefreshCw,
  Trash2,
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

const ONLINE_TIMEOUT_MS = 5 * 1000;

export default function AgentDetail() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const loadSessions = async (agentCode: string): Promise<Session[]> => {
    const allSessions: Session[] = [];
    const seenIds = new Set<string>();

    try {
      const q = query(
        collection(db, "sessions"),
        where("agentCode", "==", agentCode)
      );
      const snap = await getDocs(q);
      snap.docs.forEach((d) => {
        const session = d.data() as Session;
        if (!seenIds.has(session.id)) {
          allSessions.push(session);
          seenIds.add(session.id);
        }
      });
    } catch (err) {
      console.warn("Firebase sessions load failed:", err);
    }

    try {
      const localSessions = await getSessionsByAgent(agentCode);
      localSessions.forEach((session) => {
        if (!seenIds.has(session.id)) {
          allSessions.push(session);
          seenIds.add(session.id);
        }
      });
    } catch (err) {
      console.warn("Local sessions load failed:", err);
    }

    return allSessions.sort((a, b) => b.loginAt - a.loginAt);
  };

  useEffect(() => {
    const load = async () => {
      if (!code) return;

      try {
        let userData = await getUserLocal(code);
        if (!userData) {
          userData = (await getUser(code)) || undefined;
          if (userData) await saveUserLocal(userData);
        }
        if (userData) setUser(userData);

        setLoading(false);

        setLoadingSessions(true);
        const loadedSessions = await loadSessions(code);
        setSessions(loadedSessions);
        setLoadingSessions(false);
      } catch (err) {
        console.error("Load error:", err);
        setLoading(false);
        setLoadingSessions(false);
      }
    };

    load();
  }, [code]);

  const refreshSessions = async () => {
    if (!code) return;
    setLoadingSessions(true);
    const loaded = await loadSessions(code);
    setSessions(loaded);
    setLoadingSessions(false);
    toast.success(`تم تحديث السجل (${loaded.length} جلسة)`);
  };

  const currentPermissions: Permissions =
    user?.permissions || DEFAULT_AGENT_PERMISSIONS;

  const updatePermission = async (
    key: keyof Permissions,
    value: boolean
  ): Promise<void> => {
    if (!user) return;
    setSaving(true);
    try {
      const newPermissions: Permissions = {
        ...currentPermissions,
        [key]: value,
      };
      const updatedUser: User = { ...user, permissions: newPermissions };
      await saveUserLocal(updatedUser);
      await updateDoc(doc(db, "users", user.code), {
        permissions: newPermissions,
      });
      setUser(updatedUser);
      await addAuditLog({
        id: generateId("log"),
        action: "update_permissions",
        by: "admin",
        byName: "مدير العمليات",
        at: Date.now(),
        target: user.code,
        details: { permission: key, value },
      });
      toast.success("تم تحديث الصلاحية");
    } catch (err) {
      console.error("Update permission error:", err);
      toast.error("فشل التحديث");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (): Promise<void> => {
    if (!user) return;
    if (!confirm(user.active ? "تعطيل الحساب؟" : "تفعيل الحساب؟")) return;
    setSaving(true);
    try {
      const updatedUser: User = { ...user, active: !user.active };
      await saveUserLocal(updatedUser);
      await updateDoc(doc(db, "users", user.code), {
        active: updatedUser.active,
      });
      setUser(updatedUser);
      toast.success(updatedUser.active ? "تم التفعيل" : "تم التعطيل");
    } catch (err) {
      console.error(err);
      toast.error("فشل التحديث");
    } finally {
      setSaving(false);
    }
  };

  // ⚡ حذف العنصر نهائياً
  const handleDeleteAgent = async (): Promise<void> => {
    if (!user) return;
    if (
      !confirm(
        `هل أنت متأكد من حذف حساب العنصر "${user.name}" نهائياً؟ هذا الإجراء لا يمكن التراجع عنه.`
      )
    )
      return;

    setSaving(true);
    try {
      await deleteDoc(doc(db, "users", user.code));

      // حذف جلساته من Firebase
      try {
        const q = query(
          collection(db, "sessions"),
          where("agentCode", "==", user.code)
        );
        const snap = await getDocs(q);
        if (snap.size > 0) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      } catch (err) {
        console.warn("Sessions delete failed:", err);
      }

      await addAuditLog({
        id: generateId("log"),
        action: "delete_user",
        by: "admin",
        byName: "مدير العمليات",
        at: Date.now(),
        target: user.code,
        details: { name: user.name, employeeId: user.employeeId },
      });

      toast.success("تم حذف العنصر نهائياً");
      navigate("/admin/agents");
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("فشل الحذف");
    } finally {
      setSaving(false);
    }
  };

  const resetEverything = async (): Promise<void> => {
    if (!user) return;
    setSaving(true);
    try {
      const now = Date.now();
      const isOnlineNow = user.status === "online";

      const updatedUser: User = {
        ...user,
        accumulatedSeconds: 0,
        currentSessionStart: isOnlineNow ? now : undefined,
        lastSeenAt: now,
      };

      await saveUserLocal(updatedUser);
      await updateDoc(doc(db, "users", user.code), {
        accumulatedSeconds: 0,
        currentSessionStart: isOnlineNow ? now : null,
        lastSeenAt: now,
      });

      try {
        const q = query(
          collection(db, "sessions"),
          where("agentCode", "==", user.code)
        );
        const snap = await getDocs(q);
        if (snap.size > 0) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      } catch (err) {
        console.warn("Firebase sessions delete failed:", err);
      }

      try {
        const { clearSessionsLocal } = await import("../../offline/db");
        await clearSessionsLocal();
      } catch (err) {
        console.warn("Local sessions clear failed:", err);
      }

      setUser(updatedUser);
      setSessions([]);
      setShowResetConfirm(false);

      await addAuditLog({
        id: generateId("log"),
        action: "reset_data",
        by: "admin",
        byName: "مدير العمليات",
        at: now,
        target: user.code,
        details: { type: "reset_everything" },
      });

      toast.success("تم تصفير الوقت والجلسات");
    } catch (err) {
      console.error("Reset error:", err);
      toast.error("فشل التصفير");
    } finally {
      setSaving(false);
    }
  };

  const effectiveStatus = useMemo(() => {
    if (!user) return "offline" as const;
    if (user.status !== "online") return "offline" as const;
    const now = Date.now();
    const lastSeen = user.lastSeenAt || 0;
    if (now - lastSeen > ONLINE_TIMEOUT_MS) return "offline" as const;
    return "online" as const;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const liveSessionSeconds = useMemo(() => {
    if (!user) return 0;
    const accumulated = user.accumulatedSeconds || 0;
    if (user.status !== "online" || !user.currentSessionStart) {
      return accumulated;
    }
    const now = Date.now();
    const lastSeen = user.lastSeenAt || 0;
    if (now - lastSeen > ONLINE_TIMEOUT_MS) {
      return accumulated;
    }
    const current = Math.floor((now - user.currentSessionStart) / 1000);
    return accumulated + current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const sessionStats = useMemo(() => {
    const completedSessions = sessions.filter((s) => s.logoutAt);
    const totalSessions = sessions.length;
    const totalSeconds = completedSessions.reduce(
      (sum, s) => sum + (s.durationSeconds || 0),
      0
    );
    const lastLogin = sessions.length > 0 ? sessions[0].loginAt : null;
    const lastLogout =
      completedSessions.length > 0 ? completedSessions[0].logoutAt : null;

    return {
      totalSessions,
      completedSessions: completedSessions.length,
      totalSeconds,
      lastLogin,
      lastLogout,
    };
  }, [sessions]);

  if (loading) {
    return (
      <AdminLayout showBack>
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
      </AdminLayout>
    );
  }

  if (!user) {
    return (
      <AdminLayout showBack>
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
            العنصر غير موجود
          </h2>
          <button
            onClick={() => navigate("/admin/agents")}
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
            العودة للعناصر
          </button>
        </div>
      </AdminLayout>
    );
  }

  const isOnline = effectiveStatus === "online";
  const isStale = user.status === "online" && !isOnline;
  const { hours, minutes, seconds } = secondsToHMS(liveSessionSeconds);
  const sessionHMS = secondsToHMS(sessionStats.totalSeconds);

  const permissionLabels: Record<
    keyof Permissions,
    { label: string; desc: string }
  > = {
    canReportLost: { label: "تسجيل فقدان", desc: "السماح بتسجيل حالات الفقدان" },
    canReportFound: { label: "تسجيل عثور", desc: "السماح بتسجيل حالات العثور" },
    canSearch: { label: "البحث في الحالات", desc: "السماح بالبحث" },
    canViewAllCases: {
      label: "رؤية كل الحالات",
      desc: "إذا معطّلة → يرى بلاغاته فقط",
    },
    canSendLocation: { label: "إرسال الموقع", desc: "السماح بإرسال موقعي" },
    canDeliverCase: { label: "تسليم الحالات", desc: "تسليم المفقود لذويه" },
    canEditCase: { label: "تعديل الحالات", desc: "تعديل بيانات الحالات" },
    canDeleteCase: { label: "حذف الحالات", desc: "حذف حالات (خطر!)" },
  };

  return (
    <AdminLayout showBack>
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${isOnline ? "#10B981" : C.border}`,
          borderRadius: "12px",
          padding: "1.25rem",
          marginBottom: "1rem",
          boxShadow: isOnline ? "0 0 20px rgba(16, 185, 129, 0.15)" : "none",
          transition: "all 0.3s",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "1rem",
            marginBottom: "1rem",
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              width: "68px",
              height: "68px",
              borderRadius: "16px",
              backgroundColor: isOnline
                ? "rgba(16, 185, 129, 0.15)"
                : "rgba(100, 116, 139, 0.15)",
              border: `3px solid ${
                isOnline ? "#10B981" : "rgba(100, 116, 139, 0.4)"
              }`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "2rem",
              flexShrink: 0,
              boxShadow: isOnline
                ? "0 0 16px rgba(16, 185, 129, 0.4)"
                : "none",
            }}
          >
            {isOnline ? "😀" : "😔"}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h1
              style={{
                fontSize: "1.35rem",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
                marginBottom: "0.35rem",
              }}
            >
              {user.name}
            </h1>
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: "800",
                  color: isOnline ? "#FFFFFF" : C.textMuted,
                  padding: "0.3rem 0.85rem",
                  borderRadius: "999px",
                  backgroundColor: isOnline
                    ? "#10B981"
                    : "rgba(100, 116, 139, 0.3)",
                  border: `2px solid ${
                    isOnline ? "#10B981" : "rgba(100, 116, 139, 0.5)"
                  }`,
                  boxShadow: isOnline
                    ? "0 0 12px rgba(16, 185, 129, 0.6)"
                    : "none",
                }}
              >
                {isOnline
                  ? "🟢 متصل الآن"
                  : isStale
                  ? "🟡 متصل سابقاً"
                  : "⚪ غير متصل"}
              </span>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: "800",
                  color: user.active ? C.success : C.danger,
                  padding: "0.2rem 0.6rem",
                  borderRadius: "999px",
                  backgroundColor: user.active
                    ? "rgba(16, 185, 129, 0.15)"
                    : "rgba(220, 38, 38, 0.15)",
                  border: `1px solid ${
                    user.active
                      ? "rgba(16, 185, 129, 0.3)"
                      : "rgba(220, 38, 38, 0.3)"
                  }`,
                }}
              >
                {user.active ? "مفعّل" : "معطّل"}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            flexWrap: "wrap",
            marginBottom: "0.85rem",
          }}
        >
          <button
            onClick={() => setShowEditModal(true)}
            style={{
              flex: 1,
              minWidth: "120px",
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.8rem",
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
            تعديل البيانات
          </button>

          <button
            onClick={() => setShowResetConfirm(true)}
            disabled={saving}
            style={{
              flex: 1,
              minWidth: "120px",
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.8rem",
              border: `2px solid ${C.warning}`,
              backgroundColor: "rgba(245, 158, 11, 0.1)",
              color: C.warning,
              cursor: saving ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              opacity: saving ? 0.6 : 1,
            }}
          >
            <RotateCcw size={16} />
            تصفير شامل
          </button>

          <button
            onClick={toggleActive}
            disabled={saving}
            style={{
              flex: 1,
              minWidth: "120px",
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.8rem",
              border: `2px solid ${user.active ? C.danger : C.success}`,
              backgroundColor: user.active
                ? "rgba(220, 38, 38, 0.1)"
                : "rgba(16, 185, 129, 0.1)",
              color: user.active ? C.danger : C.success,
              cursor: saving ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              opacity: saving ? 0.6 : 1,
            }}
          >
            {user.active ? <PowerOff size={16} /> : <Power size={16} />}
            {user.active ? "تعطيل" : "تفعيل"}
          </button>

          {/* ⚡ زر الحذف النهائي */}
          <button
            onClick={handleDeleteAgent}
            disabled={saving}
            style={{
              flex: 1,
              minWidth: "120px",
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.8rem",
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
            حذف نهائي
          </button>
        </div>

        <div
          style={{
            backgroundColor: isOnline
              ? "rgba(16, 185, 129, 0.1)"
              : "rgba(100, 116, 139, 0.08)",
            border: `2px solid ${
              isOnline ? "#10B981" : "rgba(100, 116, 139, 0.2)"
            }`,
            borderRadius: "12px",
            padding: "1rem",
            textAlign: "center",
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              color: C.textMuted,
              margin: 0,
              marginBottom: "0.35rem",
              fontWeight: "700",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.35rem",
            }}
          >
            <Clock
              size={16}
              style={{ color: isOnline ? C.success : C.textMuted }}
            />
            الوقت التراكمي في الخدمة
          </p>
          <p
            style={{
              fontSize: "2.25rem",
              fontWeight: "800",
              color: isOnline ? C.success : C.textPrimary,
              margin: 0,
              fontFamily: "monospace",
              letterSpacing: "0.08em",
              direction: "ltr",
            }}
          >
            {String(hours).padStart(2, "0")}:
            {String(minutes).padStart(2, "0")}:
            {String(seconds).padStart(2, "0")}
          </p>
          {isStale && (
            <p
              style={{
                fontSize: "0.7rem",
                color: C.warning,
                margin: "0.5rem 0 0 0",
                fontWeight: "700",
              }}
            >
              ⚠ آخر نبضة قديمة — العداد متوقف
            </p>
          )}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "0.6rem",
          marginBottom: "1rem",
        }}
      >
        <InfoStatCard
          icon={<LogIn size={18} />}
          label="آخر دخول"
          value={
            sessionStats.lastLogin
              ? formatTime(sessionStats.lastLogin)
              : "لا يوجد"
          }
          color={C.success}
        />
        <InfoStatCard
          icon={<LogOut size={18} />}
          label="آخر خروج"
          value={
            sessionStats.lastLogout
              ? formatTime(sessionStats.lastLogout)
              : "لا يوجد"
          }
          color={C.danger}
        />
        <InfoStatCard
          icon={<History size={18} />}
          label="عدد الجلسات"
          value={`${sessionStats.totalSessions}`}
          color={C.info}
        />
        <InfoStatCard
          icon={<Timer size={18} />}
          label="مجموع الجلسات"
          value={`${String(sessionHMS.hours).padStart(2, "0")}:${String(
            sessionHMS.minutes
          ).padStart(2, "0")}:${String(sessionHMS.seconds).padStart(2, "0")}`}
          color={C.gold}
        />
      </div>

      <Section title="المعلومات الأساسية" icon={<UserIcon size={18} />}>
        <InfoRow
          icon={<BadgeCheck size={14} />}
          label="رمز العنصر"
          value={user.employeeId || "بدون رمز"}
          mono
        />
        <InfoRow
          icon={<Hash size={14} />}
          label="رمز الدخول"
          value={user.code}
          mono
        />
        <InfoRow
          icon={<Phone size={14} />}
          label="الهاتف"
          value={user.phone}
          mono
        />
        <InfoRow
          icon={<Activity size={14} />}
          label="آخر ظهور"
          value={
            user.lastSeenAt ? formatFullTime(user.lastSeenAt) : "غير معروف"
          }
        />
        <InfoRow
          icon={<Calendar size={14} />}
          label="تاريخ الإضافة"
          value={
            user.createdAt
              ? new Date(user.createdAt).toLocaleDateString("ar-IQ")
              : "غير معروف"
          }
        />
      </Section>

      <Section title="الصلاحيات" icon={<Shield size={18} />}>
        <p
          style={{
            fontSize: "0.72rem",
            color: C.textMuted,
            margin: 0,
            marginBottom: "0.75rem",
            fontWeight: "600",
          }}
        >
          تحكم بما يستطيع العنصر فعله داخل التطبيق
        </p>

        {(Object.keys(permissionLabels) as Array<keyof Permissions>).map(
          (key) => {
            const item = permissionLabels[key];
            const value = currentPermissions[key];

            return (
              <label
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.75rem",
                  padding: "0.75rem",
                  borderRadius: "10px",
                  backgroundColor: value
                    ? "rgba(16, 185, 129, 0.08)"
                    : "rgba(100, 116, 139, 0.08)",
                  border: `1px solid ${
                    value
                      ? "rgba(16, 185, 129, 0.3)"
                      : "rgba(100, 116, 139, 0.2)"
                  }`,
                  cursor: saving ? "not-allowed" : "pointer",
                  opacity: saving ? 0.6 : 1,
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: "800",
                      color: C.textPrimary,
                      margin: 0,
                      marginBottom: "0.15rem",
                    }}
                  >
                    {item.label}
                  </p>
                  <p
                    style={{
                      fontSize: "0.68rem",
                      color: C.textMuted,
                      margin: 0,
                      fontWeight: "600",
                    }}
                  >
                    {item.desc}
                  </p>
                </div>

                <div
                  onClick={() => updatePermission(key, !value)}
                  style={{
                    width: "48px",
                    height: "26px",
                    borderRadius: "999px",
                    backgroundColor: value
                      ? C.success
                      : "rgba(100, 116, 139, 0.4)",
                    position: "relative",
                    cursor: saving ? "not-allowed" : "pointer",
                    transition: "background-color 0.2s",
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      backgroundColor: "#FFFFFF",
                      position: "absolute",
                      top: "3px",
                      right: value ? "3px" : "calc(100% - 23px)",
                      transition: "right 0.2s",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                    }}
                  />
                </div>
              </label>
            );
          }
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
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "0.85rem",
            gap: "0.5rem",
            flexWrap: "wrap",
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
            <span style={{ color: C.gold }}>
              <History size={18} />
            </span>
            سجل الجلسات ({sessions.length})
          </h3>

          <button
            onClick={refreshSessions}
            disabled={loadingSessions}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
              padding: "0.45rem 0.8rem",
              borderRadius: "8px",
              fontWeight: "700",
              fontSize: "0.72rem",
              border: `1px solid ${C.border}`,
              backgroundColor: "rgba(201, 162, 39, 0.1)",
              color: C.gold,
              cursor: loadingSessions ? "not-allowed" : "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              opacity: loadingSessions ? 0.6 : 1,
            }}
          >
            <RefreshCw
              size={14}
              style={{
                animation: loadingSessions
                  ? "spin 1s linear infinite"
                  : "none",
              }}
            />
            تحديث
          </button>
        </div>

        {loadingSessions ? (
          <div
            style={{
              textAlign: "center",
              padding: "2rem 1rem",
              color: C.textMuted,
              fontSize: "0.85rem",
              fontWeight: "600",
            }}
          >
            جارٍ تحميل الجلسات...
          </div>
        ) : sessions.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "2rem 1rem",
              color: C.textMuted,
              fontSize: "0.85rem",
              fontWeight: "600",
            }}
          >
            لا توجد جلسات مسجّلة بعد
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
              maxHeight: "500px",
              overflowY: "auto",
            }}
          >
            {sessions.map((s) => (
              <SessionRow key={s.id} session={s} />
            ))}
          </div>
        )}
      </div>

      {showEditModal && (
        <EditAgentModal
          user={user}
          onClose={() => setShowEditModal(false)}
          onSave={(updated) => {
            setUser(updated);
            setShowEditModal(false);
          }}
        />
      )}

      {showResetConfirm && (
        <ResetConfirmModal
          userName={user.name}
          onConfirm={resetEverything}
          onClose={() => setShowResetConfirm(false)}
          saving={saving}
        />
      )}

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </AdminLayout>
  );
}

function InfoStatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "10px",
        padding: "0.85rem",
        display: "flex",
        alignItems: "center",
        gap: "0.6rem",
      }}
    >
      <div
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "8px",
          backgroundColor: `${color}20`,
          border: `1px solid ${color}40`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: color,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontSize: "0.65rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "700",
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "0.85rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: "0.15rem 0 0 0",
            fontFamily: "monospace",
            direction: "ltr",
            textAlign: "right",
          }}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function SessionRow({ session }: { session: Session }) {
  const isActive = !session.logoutAt;

  const durationSeconds = session.logoutAt
    ? session.durationSeconds || 0
    : Math.floor((Date.now() - session.loginAt) / 1000);

  const { hours, minutes, seconds } = secondsToHMS(durationSeconds);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.4rem",
        padding: "0.75rem",
        borderRadius: "10px",
        backgroundColor: isActive
          ? "rgba(16, 185, 129, 0.1)"
          : "rgba(100, 116, 139, 0.05)",
        border: `2px solid ${
          isActive ? "#10B981" : "rgba(100, 116, 139, 0.2)"
        }`,
        opacity: isActive ? 1 : 0.7,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          {isActive ? (
            <div
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "50%",
                backgroundColor: C.success,
                boxShadow: "0 0 8px #10B981",
              }}
            />
          ) : (
            <CheckCircle2 size={14} style={{ color: C.textMuted }} />
          )}
          <span
            style={{
              fontSize: "0.78rem",
              fontWeight: "800",
              color: isActive ? C.success : C.textMuted,
            }}
          >
            {isActive ? "جلسة نشطة الآن" : "جلسة مكتملة"}
          </span>
        </div>

        <span
          style={{
            fontSize: "0.85rem",
            fontWeight: "800",
            color: isActive ? C.success : C.gold,
            fontFamily: "monospace",
            direction: "ltr",
          }}
        >
          {String(hours).padStart(2, "0")}:
          {String(minutes).padStart(2, "0")}:
          {String(seconds).padStart(2, "0")}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "0.4rem",
          fontSize: "0.7rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
          <LogIn size={12} style={{ color: C.success }} />
          <span style={{ color: C.textMuted, fontWeight: "700" }}>دخول:</span>
          <span style={{ color: C.textPrimary, fontWeight: "700" }}>
            {formatTime(session.loginAt)}
          </span>
        </div>

        {session.logoutAt ? (
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}
          >
            <LogOut size={12} style={{ color: C.danger }} />
            <span style={{ color: C.textMuted, fontWeight: "700" }}>خروج:</span>
            <span style={{ color: C.textPrimary, fontWeight: "700" }}>
              {formatTime(session.logoutAt)}
            </span>
          </div>
        ) : (
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}
          >
            <Timer size={12} style={{ color: C.success }} />
            <span style={{ color: C.success, fontWeight: "800" }}>
              مستمرة الآن
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function ResetConfirmModal({
  userName,
  onConfirm,
  onClose,
  saving,
}: {
  userName: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
  saving: boolean;
}) {
  const [confirmText, setConfirmText] = useState("");
  const REQUIRED_TEXT = "تصفير شامل";
  const isValid = confirmText.trim() === REQUIRED_TEXT;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        zIndex: 99999,
        direction: "rtl",
        overflowY: "auto",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.danger}`,
          borderRadius: "16px",
          padding: "1.5rem",
          width: "100%",
          maxWidth: "440px",
          margin: "auto",
          position: "relative",
          zIndex: 100000,
        }}
      >
        <div
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "16px",
            backgroundColor: "rgba(220, 38, 38, 0.15)",
            border: `2px solid ${C.danger}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: C.danger,
            margin: "0 auto 1rem auto",
          }}
        >
          <AlertCircle size={32} />
        </div>

        <h2
          style={{
            fontSize: "1.15rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.5rem",
            textAlign: "center",
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          }}
        >
          تصفير شامل للعنصر
        </h2>

        <p
          style={{
            fontSize: "0.82rem",
            color: C.textMuted,
            margin: 0,
            marginBottom: "1rem",
            textAlign: "center",
            fontWeight: "600",
            lineHeight: "1.6",
          }}
        >
          العنصر: <strong style={{ color: C.textPrimary }}>{userName}</strong>
        </p>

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
          للتأكيد، اكتب:{" "}
          <strong style={{ color: C.danger }}>{REQUIRED_TEXT}</strong>
        </label>

        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={REQUIRED_TEXT}
          style={{
            width: "100%",
            backgroundColor: C.bgInput,
            border: `2px solid ${isValid ? C.danger : C.border}`,
            borderRadius: "10px",
            padding: "0.75rem",
            color: C.textPrimary,
            fontSize: "0.95rem",
            fontWeight: "700",
            outline: "none",
            boxSizing: "border-box",
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            marginBottom: "1rem",
          }}
          dir="rtl"
        />

        <div style={{ display: "flex", gap: "0.65rem" }}>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            style={{
              flex: 1,
              padding: "0.85rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.9rem",
              border: `2px solid ${C.border}`,
              backgroundColor: C.bgSecondary,
              color: C.textSecondary,
              cursor: saving ? "not-allowed" : "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              opacity: saving ? 0.6 : 1,
            }}
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!isValid || saving}
            style={{
              flex: 2,
              padding: "0.85rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.95rem",
              border: "none",
              backgroundColor: C.danger,
              color: "#FFFFFF",
              cursor: !isValid || saving ? "not-allowed" : "pointer",
              opacity: !isValid || saving ? 0.4 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            {saving ? (
              <span>جارٍ التصفير...</span>
            ) : (
              <>
                <RotateCcw size={18} />
                <span>تصفير نهائي</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditAgentModal({
  user,
  onClose,
  onSave,
}: {
  user: User;
  onClose: () => void;
  onSave: (user: User) => void;
}) {
  const [form, setForm] = useState({
    code: user.code,
    employeeId: user.employeeId || "",
    name: user.name,
    phone: user.phone,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!/^\d{4}$/.test(form.code)) e.code = "الرمز يجب أن يكون 4 أرقام";
    if (!form.employeeId.trim()) e.employeeId = "رمز العنصر مطلوب";
    if (!form.name.trim()) e.name = "الاسم مطلوب";
    if (!/^\d{11}$/.test(form.phone))
      e.phone = "رقم الموبايل يجب أن يكون 11 رقماً";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const now = Date.now();
      const updatedUser: User = {
        ...user,
        code: form.code,
        employeeId: form.employeeId.trim(),
        name: form.name.trim(),
        phone: form.phone,
        lastSeenAt: now,
      };

      if (form.code !== user.code) {
        const { setDoc, deleteDoc } = await import("firebase/firestore");
        await setDoc(doc(db, "users", form.code), updatedUser);
        await deleteDoc(doc(db, "users", user.code));
      } else {
        await updateDoc(doc(db, "users", user.code), {
          name: updatedUser.name,
          phone: updatedUser.phone,
          employeeId: updatedUser.employeeId,
        });
      }

      await saveUserLocal(updatedUser);

      await addAuditLog({
        id: generateId("log"),
        action: "update_case",
        by: "admin",
        byName: "مدير العمليات",
        at: now,
        target: form.code,
        details: { type: "edit_agent" },
      });

      toast.success("تم تحديث البيانات");
      onSave(updatedUser);
    } catch (err) {
      console.error(err);
      toast.error("فشل التحديث");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        zIndex: 99999,
        direction: "rtl",
        overflowY: "auto",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.gold}`,
          borderRadius: "16px",
          padding: "1.5rem",
          width: "100%",
          maxWidth: "440px",
          margin: "auto",
          position: "relative",
          zIndex: 100000,
        }}
      >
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
            <Edit3 size={22} style={{ color: C.gold }} />
            تعديل بيانات العنصر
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

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <EditField
            label="رمز العنصر (EMP-XXX)"
            error={errors.employeeId}
            required
          >
            <input
              type="text"
              value={form.employeeId}
              onChange={(e) =>
                setForm({ ...form, employeeId: e.target.value })
              }
              placeholder="مثال: EMP-001"
              dir="ltr"
              style={modalInputStyle}
            />
          </EditField>

          <EditField
            label="رمز الدخول (4 أرقام)"
            error={errors.code}
            required
          >
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={form.code}
              onChange={(e) =>
                setForm({ ...form, code: e.target.value.replace(/\D/g, "") })
              }
              dir="ltr"
              style={modalInputStyle}
            />
          </EditField>

          <EditField label="الاسم الكامل" error={errors.name} required>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              style={modalInputStyle}
            />
          </EditField>

          <EditField
            label="رقم الموبايل (11 رقم)"
            error={errors.phone}
            required
          >
            <input
              type="tel"
              inputMode="numeric"
              maxLength={11}
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })
              }
              dir="ltr"
              style={modalInputStyle}
            />
          </EditField>

          <div
            style={{ display: "flex", gap: "0.65rem", marginTop: "0.5rem" }}
          >
            <button
              type="button"
              onClick={onClose}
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
                background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
                color: "#0A1420",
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
                  <span>حفظ التعديلات</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditField({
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

const modalInputStyle: React.CSSProperties = {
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

function secondsToHMS(totalSeconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds };
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("ar-IQ", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFullTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("ar-IQ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}