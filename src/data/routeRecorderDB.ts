import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export interface RecordedPoint {
  id: number;
  pillar: number;
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
  distanceFromPrev: number;
  note?: string;
}

interface RouteRecorderDB extends DBSchema {
  points: {
    key: number;
    value: RecordedPoint;
    indexes: { "by-pillar": number };
  };
  recorderSettings: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = "karbala-route-recorder";
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<RouteRecorderDB> | null = null;

export async function getRecorderDB(): Promise<IDBPDatabase<RouteRecorderDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<RouteRecorderDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("points")) {
        const store = db.createObjectStore("points", {
          keyPath: "id",
          autoIncrement: true,
        });
        store.createIndex("by-pillar", "pillar");
      }
      if (!db.objectStoreNames.contains("recorderSettings")) {
        db.createObjectStore("recorderSettings", { keyPath: "key" });
      }
    },
  });

  return dbInstance;
}

// ═══════════════════════════════════════════
// النقاط
// ═══════════════════════════════════════════

export async function addPoint(
  point: Omit<RecordedPoint, "id">
): Promise<number> {
  const db = await getRecorderDB();
  return db.add("points", point as RecordedPoint);
}

export async function getAllPoints(): Promise<RecordedPoint[]> {
  const db = await getRecorderDB();
  const points = await db.getAll("points");
  return points.sort((a, b) => b.pillar - a.pillar);
}

export async function updatePoint(point: RecordedPoint): Promise<void> {
  const db = await getRecorderDB();
  await db.put("points", point);
}

export async function deletePoint(id: number): Promise<void> {
  const db = await getRecorderDB();
  await db.delete("points", id);
}

export async function clearAllPoints(): Promise<void> {
  const db = await getRecorderDB();
  await db.clear("points");
}

export async function getPointsCount(): Promise<number> {
  const db = await getRecorderDB();
  return db.count("points");
}

// ═══════════════════════════════════════════
// الإعدادات
// ═══════════════════════════════════════════

export async function saveRecorderSetting(
  key: string,
  value: unknown
): Promise<void> {
  const db = await getRecorderDB();
  await db.put("recorderSettings", { key, value });
}

export async function getRecorderSetting<T = unknown>(
  key: string
): Promise<T | undefined> {
  const db = await getRecorderDB();
  const item = await db.get("recorderSettings", key);
  return item?.value as T | undefined;
}