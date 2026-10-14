import { create } from "zustand";
import { getUser, addAuditLog, generateId } from "../services/firestore";
import { db } from "../firebase/config";
import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import {
  saveUserLocal,
  saveSettingLocal,
  getSettingLocal,
  saveSessionLocal,
  getActiveSessionLocal,
  updateSessionLocal,
} from "../offline/db";
import { queueUserStatus } from "../offline/sync";
import {
  startAutoLocation,
  stopAutoLocation,
} from "../services/autoLocation";
import type { User, UserRole, Session } from "../types";

const ADMIN_SECRET_CODE = "1129";
const STORAGE_KEY = "karbala_current_user";

interface AuthState {
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  error: string | null;

  loginAgent: (code: string, phone: string) => Promise<boolean>;
  loginAdmin: (secretCode: string) => Promise<boolean>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
  clearError: () => void;
}

let currentUnsubscribe: (() => void) | null = null;
let heartbeatInterval: number | null = null;

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  role: null,
  loading: false,
  error: null,

  // ═════════════════════════════════════════
  // تسجيل دخول عنصر
  // ═════════════════════════════════════════
  loginAgent: async (code: string, phone: string) => {
    set({ loading: true, error: null });

    try {
      if (!/^\d{4}$/.test(code)) {
        set({ loading: false, error: "رمز العنصر يجب أن يكون 4 أرقام" });
        return false;
      }

      if (!/^\d{11}$/.test(phone)) {
        set({ loading: false, error: "رقم الموبايل يجب أن يكون 11 رقماً" });
        return false;
      }

      let user: User | undefined = (await getUser(code)) || undefined;

      if (!user) {
        set({ loading: false, error: "الرمز أو الرقم غير صحيح" });
        return false;
      }

      await saveUserLocal(user);

      if (user.phone !== phone) {
        set({ loading: false, error: "رقم الموبايل غير مطابق" });
        return false;
      }

      if (user.active === false) {
        set({ loading: false, error: "الحساب معطّل — راجع الإدارة" });
        return false;
      }

      if (user.role !== "agent") {
        set({ loading: false, error: "هذا الحساب غير مخصص للعناصر" });
        return false;
      }

      const now = Date.now();

      const updatedUser: User = {
        ...user,
        status: "online",
        lastSeenAt: now,
        currentSessionStart: now,
        active: true,
      };

      await saveUserLocal(updatedUser);

      const sessionId = generateId("session");
      const newSession: Session = {
        id: sessionId,
        agentCode: code,
        agentName: user.name,
        employeeId: user.employeeId,
        loginAt: now,
      };

      await saveSessionLocal(newSession);

      try {
        await setDoc(doc(db, "sessions", sessionId), {
          id: sessionId,
          agentCode: code,
          agentName: user.name,
          employeeId: user.employeeId || "",
          loginAt: now,
          logoutAt: null,
          durationSeconds: 0,
        });

        await updateDoc(doc(db, "users", code), {
          status: "online",
          lastSeenAt: now,
          currentSessionStart: now,
          active: true,
        });
      } catch (err) {
        console.warn("Firebase update failed, using queue:", err);
        await queueUserStatus(code, "online");
      }

      await saveSettingLocal(STORAGE_KEY, updatedUser);

      await addAuditLog({
        id: generateId("log"),
        action: "login",
        by: code,
        byName: user.name,
        at: now,
        details: { role: "agent", sessionId },
      });

      set({
        user: updatedUser,
        role: "agent",
        loading: false,
        error: null,
      });

      startAutoLocation(code);
      sendLocationImmediately(code);
      subscribeToUserChanges(code, set);
      startHeartbeat(code);

      return true;
    } catch (err) {
      console.error("loginAgent error:", err);
      set({ loading: false, error: "حدث خطأ في تسجيل الدخول" });
      return false;
    }
  },

  // ═════════════════════════════════════════
  // تسجيل دخول الإدارة
  // ═════════════════════════════════════════
  loginAdmin: async (secretCode: string) => {
    set({ loading: true, error: null });

    try {
      if (secretCode !== ADMIN_SECRET_CODE) {
        set({ loading: false, error: "الرمز السري غير صحيح" });
        return false;
      }

      const now = Date.now();
      const adminUser: User = {
        code: "admin",
        employeeId: "ADMIN",
        name: "مدير العمليات",
        phone: "00000000000",
        role: "admin",
        status: "online",
        lastSeenAt: now,
        accumulatedSeconds: 0,
        active: true,
        createdAt: now,
      };

      await saveSettingLocal(STORAGE_KEY, adminUser);

      await addAuditLog({
        id: generateId("log"),
        action: "login",
        by: "admin",
        byName: "مدير العمليات",
        at: now,
        details: { role: "admin" },
      });

      set({
        user: adminUser,
        role: "admin",
        loading: false,
        error: null,
      });

      return true;
    } catch (err) {
      console.error("loginAdmin error:", err);
      set({ loading: false, error: "حدث خطأ في تسجيل الدخول" });
      return false;
    }
  },

  // ═════════════════════════════════════════
  // تسجيل الخروج
  // ═════════════════════════════════════════
  logout: async () => {
    const { user } = get();

    try {
      stopAutoLocation();
      stopHeartbeat();

      if (currentUnsubscribe) {
        currentUnsubscribe();
        currentUnsubscribe = null;
      }

      if (user && user.role === "agent") {
        const now = Date.now();

        try {
          const activeSession = await getActiveSessionLocal(user.code);
          if (activeSession) {
            const durationSeconds = Math.floor(
              (now - activeSession.loginAt) / 1000
            );

            const closedSession: Session = {
              ...activeSession,
              logoutAt: now,
              durationSeconds,
            };

            await updateSessionLocal(closedSession);

            try {
              await updateDoc(doc(db, "sessions", activeSession.id), {
                logoutAt: now,
                durationSeconds,
              });
            } catch (err) {
              console.warn("Could not update session in Firebase:", err);
            }
          }
        } catch (err) {
          console.error("Session close error:", err);
        }

        const sessionSeconds = user.currentSessionStart
          ? Math.floor((now - user.currentSessionStart) / 1000)
          : 0;

        const newAccumulated =
          (user.accumulatedSeconds || 0) + sessionSeconds;

        const updatedUser: User = {
          ...user,
          status: "offline",
          accumulatedSeconds: newAccumulated,
          currentSessionStart: undefined,
          lastSeenAt: now,
        };

        await saveUserLocal(updatedUser);

        try {
          await updateDoc(doc(db, "users", user.code), {
            status: "offline",
            accumulatedSeconds: newAccumulated,
            currentSessionStart: null,
            lastSeenAt: now,
          });
        } catch (err) {
          console.warn("Direct update failed:", err);
          await queueUserStatus(user.code, "offline");
        }

        await addAuditLog({
          id: generateId("log"),
          action: "logout",
          by: user.code,
          byName: user.name,
          at: now,
          details: {
            role: "agent",
            sessionSeconds,
            accumulated: newAccumulated,
          },
        });
      }

      await saveSettingLocal(STORAGE_KEY, null);

      set({
        user: null,
        role: null,
        loading: false,
        error: null,
      });
    } catch (err) {
      console.error("logout error:", err);
      set({ user: null, role: null, loading: false });
    }
  },

  // ═════════════════════════════════════════
  // استعادة الجلسة
  // ═════════════════════════════════════════
  restoreSession: async () => {
    try {
      const savedUser = await getSettingLocal<User | null>(STORAGE_KEY);

      if (savedUser && savedUser.active !== false) {
        let freshUser = savedUser;
        try {
          const remote = await getUser(savedUser.code);
          if (remote) freshUser = remote;
        } catch (err) {
          console.warn("Could not refresh user:", err);
        }

        const now = Date.now();

        const updatedUser: User =
          freshUser.role === "agent"
            ? {
                ...freshUser,
                status: "online",
                lastSeenAt: now,
                currentSessionStart: now,
              }
            : freshUser;

        if (freshUser.role === "agent") {
          await saveUserLocal(updatedUser);

          const sessionId = generateId("session");
          const newSession: Session = {
            id: sessionId,
            agentCode: freshUser.code,
            agentName: freshUser.name,
            employeeId: freshUser.employeeId,
            loginAt: now,
          };

          await saveSessionLocal(newSession);

          try {
            await setDoc(doc(db, "sessions", sessionId), {
              id: sessionId,
              agentCode: freshUser.code,
              agentName: freshUser.name,
              employeeId: freshUser.employeeId || "",
              loginAt: now,
              logoutAt: null,
              durationSeconds: 0,
            });

            await updateDoc(doc(db, "users", freshUser.code), {
              status: "online",
              lastSeenAt: now,
              currentSessionStart: now,
            });
          } catch (err) {
            console.warn("Could not save session:", err);
            await queueUserStatus(freshUser.code, "online");
          }

          await saveSettingLocal(STORAGE_KEY, updatedUser);
        }

        set({
          user: updatedUser,
          role: updatedUser.role,
          loading: false,
        });

        if (updatedUser.role === "agent") {
          startAutoLocation(updatedUser.code);
          sendLocationImmediately(updatedUser.code);
          subscribeToUserChanges(updatedUser.code, set);
          startHeartbeat(updatedUser.code);
        }
      } else {
        set({ loading: false });
      }
    } catch (err) {
      console.error("restoreSession error:", err);
      set({ loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));

// ═══════════════════════════════════════════
// ⚡ إرسال الموقع فوراً بعد تسجيل الدخول
// ═══════════════════════════════════════════
function sendLocationImmediately(code: string): void {
  if (!navigator.geolocation) return;

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const now = Date.now();
        await updateDoc(doc(db, "users", code), {
          lastLocation: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            at: now,
          },
          lastSeenAt: now,
          status: "online",
        });
      } catch (err) {
        console.warn("Initial location send failed:", err);
      }
    },
    (err) => {
      console.warn("Initial GPS error:", err.message);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

// ═══════════════════════════════════════════
// Heartbeat: تحديث lastSeenAt كل 30 ثانية
// ═══════════════════════════════════════════
function startHeartbeat(code: string): void {
  if (heartbeatInterval !== null) {
    clearInterval(heartbeatInterval);
  }

  sendHeartbeat(code);

  heartbeatInterval = window.setInterval(() => {
    sendHeartbeat(code);
  }, 30000);
}

function stopHeartbeat(): void {
  if (heartbeatInterval !== null) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
}

async function sendHeartbeat(code: string): Promise<void> {
  try {
    await updateDoc(doc(db, "users", code), {
      lastSeenAt: Date.now(),
      status: "online",
    });
  } catch (err) {
    console.warn("Heartbeat failed:", err);
  }
}

// ═══════════════════════════════════════════
// إغلاق الجلسة عند إغلاق الصفحة
// ═══════════════════════════════════════════
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    const state = useAuth.getState();
    if (state.user && state.user.role === "agent") {
      const code = state.user.code;
      const now = Date.now();

      try {
        navigator.sendBeacon?.(
          `https://firestore.googleapis.com/v1/projects/missing-center/databases/(default)/documents/users/${code}`,
          JSON.stringify({})
        );
      } catch (err) {
        // تجاهل
      }

      localStorage.setItem(
        "karbala_pending_offline",
        JSON.stringify({ code, at: now })
      );
    }
  });
}

// ═══════════════════════════════════════════
// الاستماع لتغييرات المستخدم
// ═══════════════════════════════════════════
function subscribeToUserChanges(
  code: string,
  set: (partial: Partial<AuthState>) => void
): void {
  if (currentUnsubscribe) {
    currentUnsubscribe();
  }

  try {
    const ref = doc(db, "users", code);
    currentUnsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as User;
          set({
            user: {
              ...data,
              code,
              currentSessionStart: data.currentSessionStart,
            },
          });
        }
      },
      (err) => {
        console.warn("User subscription error:", err);
      }
    );
  } catch (err) {
    console.warn("Could not subscribe to user:", err);
  }
}

export { ADMIN_SECRET_CODE };