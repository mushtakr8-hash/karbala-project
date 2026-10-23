import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase/config";
import type { Notification } from "../data/notificationsDB";
import {
  saveNotificationLocal,
  getNotificationsByUser,
} from "../data/notificationsDB";

const COLLECTION = "notifications";

// ═══════════════════════════════════════════
// إنشاء إشعار جديد
// ═══════════════════════════════════════════

export async function createNotification(
  notification: Notification
): Promise<boolean> {
  try {
    // حفظ محلي
    await saveNotificationLocal(notification);

    // حفظ في Firebase
    const ref = doc(db, COLLECTION, notification.id);
    await setDoc(ref, notification);

    return true;
  } catch (err) {
    console.error("createNotification error:", err);
    return false;
  }
}

// ═══════════════════════════════════════════
// الاستماع لإشعارات المستخدم (Realtime)
// ═══════════════════════════════════════════

export function subscribeToNotifications(
  userId: string,
  callback: (notifications: Notification[]) => void
): () => void {
  const q = query(
    collection(db, COLLECTION),
    where("toUserId", "==", userId),
    orderBy("at", "desc")
  );

  return onSnapshot(
    q,
    async (snap) => {
      const notifications = snap.docs.map(
        (d) => ({ ...d.data(), id: d.id } as Notification)
      );

      // حفظ محلي
      for (const n of notifications) {
        await saveNotificationLocal(n);
      }

      callback(notifications);
    },
    async (err) => {
      console.warn("Notifications subscription error:", err);
      // fallback: نقرأ من IndexedDB
      const local = await getNotificationsByUser(userId);
      callback(local);
    }
  );
}

// ═══════════════════════════════════════════
// تعليم إشعار كمقروء
// ═══════════════════════════════════════════

export async function markNotificationRead(id: string): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTION, id);
    await updateDoc(ref, { read: true });
    return true;
  } catch (err) {
    console.error("markNotificationRead error:", err);
    return false;
  }
}

export async function markAllNotificationsRead(
  userId: string
): Promise<boolean> {
  try {
    const q = query(
      collection(db, COLLECTION),
      where("toUserId", "==", userId),
      where("read", "==", false)
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      batch.update(d.ref, { read: true });
    });
    await batch.commit();
    return true;
  } catch (err) {
    console.error("markAllNotificationsRead error:", err);
    return false;
  }
}

// ═══════════════════════════════════════════
// حذف إشعار
// ═══════════════════════════════════════════

export async function deleteNotificationRemote(id: string): Promise<boolean> {
  try {
    const ref = doc(db, COLLECTION, id);
    await deleteDoc(ref);
    return true;
  } catch (err) {
    console.error("deleteNotificationRemote error:", err);
    return false;
  }
}

// ═══════════════════════════════════════════
// دوال مساعدة لإنشاء إشعارات جاهزة
// ═══════════════════════════════════════════

export function generateNotificationId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).substring(2, 8);
  return `notif_${ts}${rand}`;
}

export function buildCaseCreatedNotification(params: {
  toUserId: string;
  fromUserId: string;
  fromUserName: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  category: "person" | "belonging";
  type: "lost" | "found";
  priority: "normal" | "urgent";
}): Notification {
  const isUrgent = params.priority === "urgent";
  const typeLabel = params.type === "lost" ? "فقدان" : "عثور";
  const catLabel = params.category === "person" ? "شخص" : "مفقودات";

  return {
    id: generateNotificationId(),
    toUserId: params.toUserId,
    fromUserId: params.fromUserId,
    fromUserName: params.fromUserName,
    caseId: params.caseId,
    caseNumber: params.caseNumber,
    caseTitle: params.caseTitle,
    type: isUrgent ? "case_urgent" : "case_created",
    message: `${isUrgent ? "⚠️ عاجل — " : ""}حالة ${typeLabel} جديدة (${catLabel}): ${
      params.caseTitle
    }`,
    at: Date.now(),
    read: false,
  };
}