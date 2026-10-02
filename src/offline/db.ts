import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Case, User, AgentLocation, Session } from "../types";

interface KarbalaDB extends DBSchema {
  cases: {
    key: string;
    value: Case;
    indexes: { "by-status": string; "by-type": string; "by-name": string };
  };
  users: {
    key: string;
    value: User;
    indexes: { "by-status": string };
  };
  locations: {
    key: number;
    value: AgentLocation & { agentCode: string; id: number };
    indexes: { "by-agent": string };
  };
  sessions: {
    key: string;
    value: Session;
    indexes: { "by-agent": string; "by-login": number };
  };
  syncQueue: {
    key: number;
    value: SyncQueueItem;
  };
  settings: {
    key: string;
    value: { key: string; value: unknown };
  };
}

export interface SyncQueueItem {
  id?: number;
  action: "create" | "update" | "delete";
  collection:
    | "cases"
    | "users"
    | "locations"
    | "audit_logs"
    | "settings"
    | "sessions";
  docId: string;
  data: unknown;
  timestamp: number;
  retries: number;
  lastError?: string;
}

const DB_NAME = "karbala-missing-db";
const DB_VERSION = 2;

let dbInstance: IDBPDatabase<KarbalaDB> | null = null;

export async function getDB(): Promise<IDBPDatabase<KarbalaDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<KarbalaDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("cases")) {
        const casesStore = db.createObjectStore("cases", { keyPath: "id" });
        casesStore.createIndex("by-status", "status");
        casesStore.createIndex("by-type", "type");
        casesStore.createIndex("by-name", "fullName");
      }

      if (!db.objectStoreNames.contains("users")) {
        const usersStore = db.createObjectStore("users", { keyPath: "code" });
        usersStore.createIndex("by-status", "status");
      }

      if (!db.objectStoreNames.contains("locations")) {
        const locStore = db.createObjectStore("locations", {
          keyPath: "id",
          autoIncrement: true,
        });
        locStore.createIndex("by-agent", "agentCode");
      }

      if (!db.objectStoreNames.contains("sessions")) {
        const sessionStore = db.createObjectStore("sessions", {
          keyPath: "id",
        });
        sessionStore.createIndex("by-agent", "agentCode");
        sessionStore.createIndex("by-login", "loginAt");
      }

      if (!db.objectStoreNames.contains("syncQueue")) {
        db.createObjectStore("syncQueue", {
          keyPath: "id",
          autoIncrement: true,
        });
      }

      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    },
  });

  return dbInstance;
}

// ═══════════════════════════════════════════
// الحالات
// ═══════════════════════════════════════════

export async function saveCaseLocal(caseData: Case): Promise<void> {
  const db = await getDB();
  await db.put("cases", caseData);
}

export async function saveCasesLocal(cases: Case[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction("cases", "readwrite");
  await tx.store.clear();
  for (const c of cases) {
    await tx.store.put(c);
  }
  await tx.done;
}

export async function getCaseLocal(id: string): Promise<Case | undefined> {
  const db = await getDB();
  return db.get("cases", id);
}

export async function getAllCasesLocal(): Promise<Case[]> {
  const db = await getDB();
  return db.getAll("cases");
}

export async function getCasesByStatusLocal(
  status: string
): Promise<Case[]> {
  const db = await getDB();
  return db.getAllFromIndex("cases", "by-status", status);
}

export async function deleteCaseLocal(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("cases", id);
}

export async function clearCasesLocal(): Promise<void> {
  const db = await getDB();
  await db.clear("cases");
}

// ═══════════════════════════════════════════
// المستخدمون
// ═══════════════════════════════════════════

export async function saveUserLocal(user: User): Promise<void> {
  const db = await getDB();
  await db.put("users", user);
}

export async function getUserLocal(code: string): Promise<User | undefined> {
  const db = await getDB();
  return db.get("users", code);
}

export async function getAllUsersLocal(): Promise<User[]> {
  const db = await getDB();
  return db.getAll("users");
}

export async function clearUsersLocal(): Promise<void> {
  const db = await getDB();
  await db.clear("users");
}

// ═══════════════════════════════════════════
// المواقع
// ═══════════════════════════════════════════

export async function saveLocationLocal(
  agentCode: string,
  location: AgentLocation
): Promise<void> {
  const db = await getDB();
  await db.add("locations", {
    ...location,
    agentCode,
    id: Date.now(),
  });
}

export async function getLocationsByAgent(
  agentCode: string
): Promise<Array<AgentLocation & { agentCode: string; id: number }>> {
  const db = await getDB();
  return db.getAllFromIndex("locations", "by-agent", agentCode);
}

// ═══════════════════════════════════════════
// الجلسات
// ═══════════════════════════════════════════

export async function saveSessionLocal(session: Session): Promise<void> {
  const db = await getDB();
  await db.put("sessions", session);
}

export async function getSessionLocal(id: string): Promise<Session | undefined> {
  const db = await getDB();
  return db.get("sessions", id);
}

export async function getSessionsByAgent(
  agentCode: string
): Promise<Session[]> {
  const db = await getDB();
  const sessions = await db.getAllFromIndex("sessions", "by-agent", agentCode);
  return sessions.sort((a, b) => b.loginAt - a.loginAt);
}

export async function getAllSessionsLocal(): Promise<Session[]> {
  const db = await getDB();
  const sessions = await db.getAll("sessions");
  return sessions.sort((a, b) => b.loginAt - a.loginAt);
}

export async function getActiveSessionLocal(
  agentCode: string
): Promise<Session | undefined> {
  const sessions = await getSessionsByAgent(agentCode);
  return sessions.find((s) => !s.logoutAt);
}

export async function updateSessionLocal(session: Session): Promise<void> {
  const db = await getDB();
  await db.put("sessions", session);
}

export async function clearSessionsLocal(): Promise<void> {
  const db = await getDB();
  await db.clear("sessions");
}

// ═══════════════════════════════════════════
// طابور المزامنة
// ═══════════════════════════════════════════

export async function addToSyncQueue(
  item: Omit<SyncQueueItem, "id" | "retries">
): Promise<number> {
  const db = await getDB();
  return db.add("syncQueue", {
    ...item,
    retries: 0,
  } as SyncQueueItem);
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getDB();
  return db.getAll("syncQueue");
}

export async function removeFromSyncQueue(id: number): Promise<void> {
  const db = await getDB();
  await db.delete("syncQueue", id);
}

export async function updateSyncQueueItem(
  item: SyncQueueItem
): Promise<void> {
  const db = await getDB();
  await db.put("syncQueue", item);
}

export async function clearSyncQueue(): Promise<void> {
  const db = await getDB();
  await db.clear("syncQueue");
}

export async function getSyncQueueCount(): Promise<number> {
  const db = await getDB();
  return db.count("syncQueue");
}

// ═══════════════════════════════════════════
// الإعدادات
// ═══════════════════════════════════════════

export async function saveSettingLocal(
  key: string,
  value: unknown
): Promise<void> {
  const db = await getDB();
  await db.put("settings", { key, value });
}

export async function getSettingLocal<T = unknown>(
  key: string
): Promise<T | undefined> {
  const db = await getDB();
  const item = await db.get("settings", key);
  return item?.value as T | undefined;
}

// ═══════════════════════════════════════════
// حذف كل شيء
// ═══════════════════════════════════════════

export async function clearAllLocal(): Promise<void> {
  const db = await getDB();
  await Promise.all([
    db.clear("cases"),
    db.clear("users"),
    db.clear("locations"),
    db.clear("sessions"),
    db.clear("syncQueue"),
  ]);
}