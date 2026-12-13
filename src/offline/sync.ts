import {
  getDB,
  addToSyncQueue,
  getSyncQueue,
  removeFromSyncQueue,
  updateSyncQueueItem,
  type SyncQueueItem,
} from "./db";
import {
  createCase,
  updateCase,
  deleteCase,
  updateUserStatus,
} from "../services/firestore";
import { syncChatMessage } from "../services/chatService";
import type { Case, AgentLocation, ChatMessage } from "../types";

// ═══════════════════════════════════════════
// حالة الشبكة والمزامنة
// ═══════════════════════════════════════════

let isOnline = navigator.onLine;
let isSyncing = false;
let syncListeners: Array<(status: SyncStatus) => void> = [];

export interface SyncStatus {
  online: boolean;
  syncing: boolean;
  pending: number;
  lastSyncAt: number | null;
  lastError: string | null;
}

let currentStatus: SyncStatus = {
  online: isOnline,
  syncing: false,
  pending: 0,
  lastSyncAt: null,
  lastError: null,
};

// ═══════════════════════════════════════════
// مراقبة حالة الشبكة
// ═══════════════════════════════════════════

export function initNetworkMonitor(): void {
  window.addEventListener("online", () => {
    isOnline = true;
    updateStatus({ online: true, lastError: null });
    console.log("🟢 عاد الإنترنت — بدء المزامنة");
    syncPending().catch(console.error);
  });

  window.addEventListener("offline", () => {
    isOnline = false;
    updateStatus({ online: false });
    console.log("🔴 انقطع الإنترنت — العمل محلياً");
  });
}

// ═══════════════════════════════════════════
// إدارة الحالة
// ═══════════════════════════════════════════

function updateStatus(updates: Partial<SyncStatus>): void {
  currentStatus = { ...currentStatus, ...updates };
  syncListeners.forEach((listener) => listener(currentStatus));
}

export function getSyncStatus(): SyncStatus {
  return currentStatus;
}

export function subscribeToSyncStatus(
  listener: (status: SyncStatus) => void
): () => void {
  syncListeners.push(listener);
  listener(currentStatus);
  return () => {
    syncListeners = syncListeners.filter((l) => l !== listener);
  };
}

export async function updatePendingCount(): Promise<void> {
  const db = await getDB();
  const count = await db.count("syncQueue");
  updateStatus({ pending: count });
}

// ═══════════════════════════════════════════
// إضافة عمليات إلى الطابور
// ═══════════════════════════════════════════

export async function queueCaseCreate(caseData: Case): Promise<void> {
  await addToSyncQueue({
    action: "create",
    collection: "cases",
    docId: caseData.id,
    data: caseData,
    timestamp: Date.now(),
  });
  await updatePendingCount();

  if (isOnline) {
    syncPending().catch(console.error);
  }
}

export async function queueCaseUpdate(
  caseId: string,
  updates: Partial<Case>
): Promise<void> {
  await addToSyncQueue({
    action: "update",
    collection: "cases",
    docId: caseId,
    data: updates,
    timestamp: Date.now(),
  });
  await updatePendingCount();

  if (isOnline) {
    syncPending().catch(console.error);
  }
}

export async function queueCaseDelete(caseId: string): Promise<void> {
  await addToSyncQueue({
    action: "delete",
    collection: "cases",
    docId: caseId,
    data: null,
    timestamp: Date.now(),
  });
  await updatePendingCount();

  if (isOnline) {
    syncPending().catch(console.error);
  }
}

export async function queueUserStatus(
  code: string,
  status: "online" | "offline",
  location?: AgentLocation
): Promise<void> {
  let cleanLocation: AgentLocation | undefined = undefined;
  if (location) {
    cleanLocation = {
      lat: location.lat,
      lng: location.lng,
      at: location.at,
    };
    if (location.pillar !== undefined && location.pillar !== null) {
      cleanLocation.pillar = location.pillar;
    }
    if (location.note !== undefined && location.note !== null && location.note !== "") {
      cleanLocation.note = location.note;
    }
  }

  await addToSyncQueue({
    action: "update",
    collection: "users",
    docId: code,
    data: {
      status,
      lastLocation: cleanLocation,
      lastSeenAt: Date.now(),
    },
    timestamp: Date.now(),
  });
  await updatePendingCount();

  if (isOnline) {
    syncPending().catch(console.error);
  }
}

// ═══════════════════════════════════════════
// المزامنة الفعلية
// ═══════════════════════════════════════════

const MAX_RETRIES = 5;

export async function syncPending(): Promise<void> {
  if (isSyncing) {
    console.log("⏳ المزامنة قيد التشغيل...");
    return;
  }

  if (!isOnline) {
    console.log("🔴 لا يوجد إنترنت — انتظار");
    return;
  }

  isSyncing = true;
  updateStatus({ syncing: true, lastError: null });

  try {
    const queue = await getSyncQueue();
    console.log(`📤 مزامنة ${queue.length} عملية...`);

    let successCount = 0;
    let failCount = 0;

    for (const item of queue) {
      const success = await processSyncItem(item);
      if (success) {
        await removeFromSyncQueue(item.id!);
        successCount++;
      } else {
        failCount++;
      }
    }

    await updatePendingCount();
    updateStatus({
      syncing: false,
      lastSyncAt: Date.now(),
      lastError: failCount > 0 ? `${failCount} عمليات فشلت` : null,
    });

    console.log(`✅ نجحت: ${successCount} | ❌ فشلت: ${failCount}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "خطأ غير معروف";
    console.error("syncPending error:", err);
    updateStatus({ syncing: false, lastError: msg });
  } finally {
    isSyncing = false;
  }
}

// ═══════════════════════════════════════════
// معالجة عنصر واحد من الطابور
// ═══════════════════════════════════════════

async function processSyncItem(item: SyncQueueItem): Promise<boolean> {
  try {
    switch (item.collection) {
      case "cases":
        return await syncCaseItem(item);
      case "users":
        return await syncUserItem(item);
      case "chat_messages": // ⚡ إضافة حالة الدردشة
        return await syncChatMessage(item.data as ChatMessage);
      default:
        console.warn(`⚠️ نوع غير معروف: ${item.collection}`);
        return true;
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`❌ فشل مزامنة ${item.collection}/${item.docId}:`, errorMsg);

    const updatedItem: SyncQueueItem = {
      ...item,
      retries: (item.retries || 0) + 1,
      lastError: errorMsg,
    };

    if (updatedItem.retries >= MAX_RETRIES) {
      console.error(
        `🗑️ حذف عنصر من الطابور بعد ${MAX_RETRIES} محاولات:`,
        item.docId
      );
      await removeFromSyncQueue(item.id!);
      return true;
    }

    await updateSyncQueueItem(updatedItem);
    return false;
  }
}

async function syncCaseItem(item: SyncQueueItem): Promise<boolean> {
  const data = item.data as Case | Partial<Case> | null;

  switch (item.action) {
    case "create":
      return await createCase(data as Case);
    case "update":
      return await updateCase(item.docId, data as Partial<Case>);
    case "delete":
      return await deleteCase(item.docId);
    default:
      return true;
  }
}

async function syncUserItem(item: SyncQueueItem): Promise<boolean> {
  const data = item.data as {
    status?: "online" | "offline";
    lastLocation?: AgentLocation;
  };

  if (data.status) {
    return await updateUserStatus(item.docId, data.status, data.lastLocation);
  }
  return true;
}

// ═══════════════════════════════════════════
// مزامنة دورية تلقائية
// ═══════════════════════════════════════════

let syncIntervalId: number | null = null;

export function startAutoSync(intervalMs = 30000): void {
  if (syncIntervalId) return;

  syncIntervalId = window.setInterval(() => {
    if (isOnline) {
      syncPending().catch(console.error);
    }
  }, intervalMs);

  console.log(`🔄 مزامنة تلقائية كل ${intervalMs / 1000} ثانية`);
}

export function stopAutoSync(): void {
  if (syncIntervalId) {
    clearInterval(syncIntervalId);
    syncIntervalId = null;
    console.log("⏹️ إيقاف المزامنة التلقائية");
  }
}

// ═══════════════════════════════════════════
// تهيئة كاملة
// ═══════════════════════════════════════════

export async function initSync(): Promise<void> {
  initNetworkMonitor();
  await updatePendingCount();
  startAutoSync(30000);

  if (isOnline) {
    syncPending().catch(console.error);
  }
}