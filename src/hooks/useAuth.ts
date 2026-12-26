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
const HEARTBEAT_INTERVAL = 3000;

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
let locationWatchInterval: number | null = null;

// ⚡ فحص صلاحية الموقع
function checkLocationPermission(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => resolve(true),
      () => resolve(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

// ⚡ بدء مراقبة الموقع (إذا توقف يسجل خروج)
function startLocationWatch(): void {
  if (locationWatchInterval !== null) {
    clearInterval(locationWatchInterval);
  }

  locationWatchInterval = window.setInterval(async () => {
    const state = useAuth.getState();
    if (!state.user || state.user.role !== "agent") return;

    const ok = await checkLocationPermission();
    if (!ok) {
      console.warn("⚠️ الموقع توقف — تسجيل خروج تلقائي");
      await state.logout();
    }
  }, 5000);
}

function stopLocationWatch(): void {
  if (locationWatchInterval !== null) {
    clearInterval(locationWatchInterval);
    locationWatchInterval = null;
  }
}

async function closeOldSessions(code: string): Promise<void> {
  try {
    const activeSession = await getActiveSessionLocal(code);
    if (activeSession && !activeSession.logoutAt) {
      const now = Date.now();
      const durationSeconds = Math.floor((now - activeSession.loginAt) / 1000);
      await updateSessionLocal({
        ...activeSession,
        logoutAt: now,
        durationSeconds,
      });
      try {
        await updateDoc(doc(db, "sessions", activeSession.id), {
          logoutAt: now,
          durationSeconds,
        });
      } catch (err) {
        console.warn("closeOldSessions:", err);
      }
    }
  } catch (err) {
    console.error("closeOldSessions error:", err);
  }
}

async function closeCurrentSession(user: User): Promise<number> {
  const now = Date.now();
  let sessionSeconds = 0;

  try {
    const activeSession = await getActiveSessionLocal(user.code);
    if (activeSession && !activeSession.logoutAt) {
      sessionSeconds = Math.floor((now - activeSession.loginAt) / 1000);
      await updateSessionLocal({
        ...activeSession,
        logoutAt: now,
        durationSeconds: sessionSeconds,
      });

      try {
        await updateDoc(doc(db, "sessions", activeSession.id), {
          logoutAt: now,
          durationSeconds: sessionSeconds,
        });
      } catch (err) {
        console.warn("Close session Firebase:", err);
      }
    }
  } catch (err) {
    console.error("closeCurrentSession:", err);
  }

  return (user.accumulatedSeconds || 0) + sessionSeconds;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  role: null,
  loading: false,
  error: null,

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

      // ⚡ فحص صلاحية الموقع قبل الدخول
      const hasLocation = await checkLocationPermission();
      if (!hasLocation) {
        set({
          loading: false,
          error: "⚠️ يجب السماح بالوصول للموقع (GPS) للدخول إلى التطبيق",
        });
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

      await closeOldSessions(code);

      const now = Date.now();

      const updatedUser: User = {
        ...user,
        status: "online",
        lastSeenAt: now,
        currentSessionStart: now,
        accumulatedSeconds: user.accumulatedSeconds || 0,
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
          accumulatedSeconds: user.accumulatedSeconds || 0,
        });
      } catch (err) {
        console.warn("Firebase update failed:", err);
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
      subscribeToUserChanges(code, set);
      startHeartbeat(code);
      startLocationWatch(); // ⚡ بدء مراقبة الموقع

      return true;
    } catch (err) {
      console.error("loginAgent error:", err);
      set({ loading: false, error: "حدث خطأ في تسجيل الدخول" });
      return false;
    }
  },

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

  logout: async () => {
    const { user } = get();

    try {
      stopAutoLocation();
      stopHeartbeat();
      stopLocationWatch(); // ⚡ إيقاف مراقبة الموقع

      if (currentUnsubscribe) {
        currentUnsubscribe();
        currentUnsubscribe = null;
      }

      if (user && user.role === "agent") {
        const now = Date.now();
        const newAccumulated = await closeCurrentSession(user);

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
          console.warn("logout update:", err);
          await queueUserStatus(user.code, "offline");
        }

        await addAuditLog({
          id: generateId("log"),
          action: "logout",
          by: user.code,
          byName: user.name,
          at: now,
          details: { role: "agent", accumulated: newAccumulated },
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

  restoreSession: async () => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        set({ loading: false });
        return;
      }
      const savedUser = await getSettingLocal<User | null>(STORAGE_KEY);

      if (savedUser && savedUser.active !== false) {
        let freshUser = savedUser;
        try {
          const remote = await getUser(savedUser.code);
          if (remote) freshUser = remote;
        } catch (err) {
          console.warn("restoreSession getUser:", err);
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
          await closeOldSessions(freshUser.code);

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
            console.warn("restoreSession update:", err);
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
          subscribeToUserChanges(updatedUser.code, set);
          startHeartbeat(updatedUser.code);
          startLocationWatch(); // ⚡ بدء مراقبة الموقع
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

function startHeartbeat(code: string): void {
  if (heartbeatInterval !== null) {
    clearInterval(heartbeatInterval);
  }

  sendHeartbeat(code);

  heartbeatInterval = window.setInterval(() => {
    sendHeartbeat(code);
  }, HEARTBEAT_INTERVAL);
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

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    const state = useAuth.getState();
    if (state.user && state.user.role === "agent") {
      const now = Date.now();
      const code = state.user.code;

      const sessionSeconds = state.user.currentSessionStart
        ? Math.floor((now - state.user.currentSessionStart) / 1000)
        : 0;
      const newAccumulated =
        (state.user.accumulatedSeconds || 0) + sessionSeconds;

      try {
        const url = `https://firestore.googleapis.com/v1/projects/missing-center/databases/(default)/documents/users/${code}?updateMask.fieldPaths=status&updateMask.fieldPaths=currentSessionStart&updateMask.fieldPaths=accumulatedSeconds&updateMask.fieldPaths=lastSeenAt`;

        const payload = JSON.stringify({
          fields: {
            status: { stringValue: "offline" },
            currentSessionStart: { nullValue: null },
            accumulatedSeconds: { integerValue: String(newAccumulated) },
            lastSeenAt: { integerValue: String(now) },
          },
        });

        navigator.sendBeacon?.(url, payload);
      } catch (err) {
        console.warn("pagehide beacon:", err);
      }
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      const state = useAuth.getState();
      if (state.user && state.user.role === "agent") {
        sendHeartbeat(state.user.code);
      }
    }
  });

  window.addEventListener("beforeunload", () => {
    const state = useAuth.getState();
    if (state.user && state.user.role === "agent") {
      const now = Date.now();
      const code = state.user.code;

      const sessionSeconds = state.user.currentSessionStart
        ? Math.floor((now - state.user.currentSessionStart) / 1000)
        : 0;
      const newAccumulated =
        (state.user.accumulatedSeconds || 0) + sessionSeconds;

      try {
        const url = `https://firestore.googleapis.com/v1/projects/missing-center/databases/(default)/documents/users/${code}?updateMask.fieldPaths=status&updateMask.fieldPaths=currentSessionStart&updateMask.fieldPaths=accumulatedSeconds&updateMask.fieldPaths=lastSeenAt`;

        const payload = JSON.stringify({
          fields: {
            status: { stringValue: "offline" },
            currentSessionStart: { nullValue: null },
            accumulatedSeconds: { integerValue: String(newAccumulated) },
            lastSeenAt: { integerValue: String(now) },
          },
        });

        navigator.sendBeacon?.(url, payload);
      } catch (err) {
        console.warn("beforeunload beacon:", err);
      }
    }
  });

  document.addEventListener("visibilitychange", () => {
    const state = useAuth.getState();
    if (state.user && state.user.role === "agent") {
      if (document.visibilityState === "visible") {
        sendHeartbeat(state.user.code);
      }
    }
  });
}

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