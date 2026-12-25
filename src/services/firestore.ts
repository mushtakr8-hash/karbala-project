import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
} from "firebase/firestore";

import { db } from "../firebase/config";
import type {
  User,
  Case,
  AuditLog,
  SystemSettings,
  AgentLocation,
  CaseStatus,
} from "../types";

export const COLLECTIONS = {
  USERS: "users",
  CASES: "cases",
  AUDIT_LOGS: "audit_logs",
  SETTINGS: "settings",
  AGENT_POSITIONS: "agents_positions",
  SESSIONS: "sessions",
} as const;

// ═══════════════════════════════════════════
// ⚡ دالة تنظيف: تحذف undefined بشكل عميق
// ═══════════════════════════════════════════

export function cleanUndefined(
  obj: Record<string, unknown>
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  Object.keys(obj).forEach((key) => {
    const value = obj[key];
    if (value !== undefined) {
      if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date)
      ) {
        cleaned[key] = cleanUndefined(value as Record<string, unknown>);
      } else {
        cleaned[key] = value;
      }
    }
  });
  return cleaned;
}

// ═══════════════════════════════════════════
// المستخدمون
// ═══════════════════════════════════════════

export async function getUser(code: string): Promise<User | null> {
  try {
    const ref = doc(db, COLLECTIONS.USERS, code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { code: snap.id, ...snap.data() } as User;
  } catch (err) {
    console.error("getUser error:", err);
    return null;
  }
}

export async function getAllUsers(): Promise<User[]> {
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.USERS));
    return snap.docs.map((d) => ({ code: d.id, ...d.data() } as User));
  } catch (err) {
    console.error("getAllUsers error:", err);
    return [];
  }
}

export async function createUser(user: User): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.USERS, user.code);
    const cleanedUser = cleanUndefined({
      ...user,
      lastSeenAt: Date.now(),
    });
    await setDoc(ref, cleanedUser);
    return true;
  } catch (err) {
    console.error("createUser error:", err);
    return false;
  }
}

// ⚡ التعديل المهم هنا: لا نغير currentSessionStart لما online
export async function updateUserStatus(
  code: string,
  status: "online" | "offline",
  location?: AgentLocation
): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.USERS, code);
    const rawData: Record<string, unknown> = {
      status,
      lastSeenAt: Date.now(),
    };
    if (location) {
      rawData.lastLocation = location;
    }
    // ⚡ لا نغير currentSessionStart لما online (نحافظ عليه من loginAgent)
    // نخليه null فقط لما offline
    if (status === "offline") {
      rawData.currentSessionStart = null;
    }
    const data = cleanUndefined(rawData);
    await updateDoc(ref, data);
    return true;
  } catch (err) {
    console.error("updateUserStatus error:", err);
    return false;
  }
}

export function subscribeToUsers(
  callback: (users: User[]) => void
): () => void {
  const q = collection(db, COLLECTIONS.USERS);
  return onSnapshot(q, (snap) => {
    const users = snap.docs.map(
      (d) => ({ code: d.id, ...d.data() } as User)
    );
    callback(users);
  });
}

// ═══════════════════════════════════════════
// الحالات
// ═══════════════════════════════════════════

export async function getCase(id: string): Promise<Case | null> {
  try {
    const ref = doc(db, COLLECTIONS.CASES, id);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Case;
  } catch (err) {
    console.error("getCase error:", err);
    return null;
  }
}

export async function getAllCases(): Promise<Case[]> {
  try {
    const q = query(
      collection(db, COLLECTIONS.CASES),
      orderBy("reportedAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Case));
  } catch (err) {
    console.error("getAllCases error:", err);
    return [];
  }
}

export async function getCasesByStatus(
  status: CaseStatus
): Promise<Case[]> {
  try {
    const q = query(
      collection(db, COLLECTIONS.CASES),
      where("status", "==", status),
      orderBy("reportedAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Case));
  } catch (err) {
    console.error("getCasesByStatus error:", err);
    return [];
  }
}

export async function createCase(caseData: Case): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.CASES, caseData.id);
    const cleaned = cleanUndefined(caseData as unknown as Record<string, unknown>);
    await setDoc(ref, cleaned);
    return true;
  } catch (err) {
    console.error("createCase error:", err);
    return false;
  }
}

export async function updateCase(
  id: string,
  updates: Partial<Case>
): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.CASES, id);
    const cleanedUpdates = cleanUndefined({
      ...updates,
      updatedAt: Date.now(),
    });
    await updateDoc(ref, cleanedUpdates);
    return true;
  } catch (err) {
    console.error("updateCase error:", err);
    return false;
  }
}

export async function deleteCase(id: string): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.CASES, id);
    await deleteDoc(ref);
    return true;
  } catch (err) {
    console.error("deleteCase error:", err);
    return false;
  }
}

export function subscribeToCases(
  callback: (cases: Case[]) => void
): () => void {
  const q = query(
    collection(db, COLLECTIONS.CASES),
    orderBy("reportedAt", "desc"),
    limit(2000)
  );
  return onSnapshot(q, (snap) => {
    const cases = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() } as Case)
    );
    callback(cases);
  });
}

// ═══════════════════════════════════════════
// سجل التدقيق
// ═══════════════════════════════════════════

export async function addAuditLog(log: AuditLog): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.AUDIT_LOGS, log.id);
    const cleaned = cleanUndefined(log as unknown as Record<string, unknown>);
    await setDoc(ref, cleaned);
    return true;
  } catch (err) {
    console.error("addAuditLog error:", err);
    return false;
  }
}

export async function getRecentAuditLogs(
  count = 100
): Promise<AuditLog[]> {
  try {
    const q = query(
      collection(db, COLLECTIONS.AUDIT_LOGS),
      orderBy("at", "desc"),
      limit(count)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog));
  } catch (err) {
    console.error("getRecentAuditLogs error:", err);
    return [];
  }
}

// ═══════════════════════════════════════════
// الإعدادات
// ═══════════════════════════════════════════

export async function getSettings(): Promise<SystemSettings | null> {
  try {
    const ref = doc(db, COLLECTIONS.SETTINGS, "system");
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as SystemSettings;
  } catch (err) {
    console.error("getSettings error:", err);
    return null;
  }
}

export async function updateSettings(
  settings: Partial<SystemSettings>
): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.SETTINGS, "system");
    const cleaned = cleanUndefined(
      settings as unknown as Record<string, unknown>
    );
    await setDoc(ref, cleaned, { merge: true });
    return true;
  } catch (err) {
    console.error("updateSettings error:", err);
    return false;
  }
}

export async function getCaseCounter(): Promise<number> {
  const settings = await getSettings();
  return settings?.caseCounter || 0;
}

export async function incrementCaseCounter(): Promise<number> {
  try {
    const settings = await getSettings();
    const newCount = (settings?.caseCounter || 0) + 1;
    await updateSettings({ caseCounter: newCount });
    return newCount;
  } catch (err) {
    console.error("incrementCaseCounter error:", err);
    return 1;
  }
}

// ═══════════════════════════════════════════
// تصفير
// ═══════════════════════════════════════════

export async function deleteAllCases(): Promise<boolean> {
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.CASES));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return true;
  } catch (err) {
    console.error("deleteAllCases error:", err);
    return false;
  }
}

export async function deleteAllAuditLogs(): Promise<boolean> {
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.AUDIT_LOGS));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return true;
  } catch (err) {
    console.error("deleteAllAuditLogs error:", err);
    return false;
  }
}

// ═══════════════════════════════════════════
// معرفات
// ═══════════════════════════════════════════

export function generateCaseNumber(counter: number): string {
  const year = new Date().getFullYear();
  const padded = String(counter).padStart(4, "0");
  return `C-${year}-${padded}`;
}

export function generateId(prefix = ""): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return prefix ? `${prefix}_${timestamp}${random}` : `${timestamp}${random}`;
}export async function deleteUser(code: string): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTIONS.USERS, code);
    await deleteDoc(ref);
    return true;
  } catch (err) {
    console.error("deleteUser error:", err);
    return false;
  }
}