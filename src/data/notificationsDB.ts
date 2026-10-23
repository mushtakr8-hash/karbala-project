import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export interface Notification {
  id: string;
  toUserId: string;
  fromUserId: string;
  fromUserName: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  type: "case_created" | "case_updated" | "case_delivered" | "case_urgent";
  message: string;
  at: number;
  read: boolean;
}

interface NotificationsDB extends DBSchema {
  notifications: {
    key: string;
    value: Notification;
    indexes: { "by-user": string; "by-read": string };
  };
}

const DB_NAME = "karbala-notifications";
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<NotificationsDB> | null = null;

export async function getNotificationsDB(): Promise<
  IDBPDatabase<NotificationsDB>
> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<NotificationsDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("notifications")) {
        const store = db.createObjectStore("notifications", {
          keyPath: "id",
        });
        store.createIndex("by-user", "toUserId");
        store.createIndex("by-read", "read");
      }
    },
  });

  return dbInstance;
}

export async function saveNotificationLocal(
  notification: Notification
): Promise<void> {
  const db = await getNotificationsDB();
  await db.put("notifications", notification);
}

export async function getNotificationsByUser(
  userId: string
): Promise<Notification[]> {
  const db = await getNotificationsDB();
  const items = await db.getAllFromIndex("notifications", "by-user", userId);
  return items.sort((a, b) => b.at - a.at);
}

export async function getUnreadCount(userId: string): Promise<number> {
  const notifications = await getNotificationsByUser(userId);
  return notifications.filter((n) => !n.read).length;
}

export async function markAsRead(id: string): Promise<void> {
  const db = await getNotificationsDB();
  const notif = await db.get("notifications", id);
  if (notif) {
    await db.put("notifications", { ...notif, read: true });
  }
}

export async function markAllAsRead(userId: string): Promise<void> {
  const db = await getNotificationsDB();
  const notifications = await getNotificationsByUser(userId);
  for (const n of notifications) {
    if (!n.read) {
      await db.put("notifications", { ...n, read: true });
    }
  }
}

export async function deleteNotification(id: string): Promise<void> {
  const db = await getNotificationsDB();
  await db.delete("notifications", id);
}

export async function clearAllNotifications(): Promise<void> {
  const db = await getNotificationsDB();
  await db.clear("notifications");
}