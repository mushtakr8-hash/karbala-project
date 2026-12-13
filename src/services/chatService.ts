import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  doc, 
  setDoc 
} from "firebase/firestore";
import { db } from "../firebase/config";
import type { ChatMessage } from "../types";
import { 
  saveChatMessageLocal, 
  getAllChatMessagesLocal, 
  updateChatMessageStatusLocal,
  addToSyncQueue
} from "../offline/db";

const COLLECTION = "chat_messages";

// ═══════════════════════════════════════════
// ⚡ إرسال رسالة
// ═══════════════════════════════════════════
export async function sendMessage(
  text: string,
  senderId: string,
  senderName: string,
  senderRole: "agent" | "admin",
  receiverId: string = "public", 
  receiverName: string = "الجميع"
): Promise<boolean> {
  const now = Date.now();
  const messageId = `msg_${now}_${Math.random().toString(36).substring(2, 8)}`;

  const message: ChatMessage = {
    id: messageId,
    text: text.trim(),
    senderId,
    senderName,
    senderRole,
    receiverId,
    receiverName,
    createdAt: now,
    status: "sending",
  };

  // 1. الحفظ المحلي الفوري
  await saveChatMessageLocal(message);

  // 2. الإرسال
  try {
    if (navigator.onLine) {
      await setDoc(doc(db, COLLECTION, messageId), {
        ...message,
        status: "sent",
      });
      await updateChatMessageStatusLocal(messageId, "sent");
      return true;
    } else {
      await addToSyncQueue({
        action: "create",
        collection: "chat_messages",
        docId: messageId,
        data: message,
        timestamp: now,
      });
      return true;
    }
  } catch (error) {
    console.error("Send message error:", error);
    await updateChatMessageStatusLocal(messageId, "failed");
    return false;
  }
}

// ═══════════════════════════════════════════
// ⚡ الاستماع لكل الرسائل (بدون فلترة في السيرفر)
// ═══════════════════════════════════════════
export function subscribeToAllMessages(
  callback: (messages: ChatMessage[]) => void
): () => void {
  const q = query(
    collection(db, COLLECTION),
    orderBy("createdAt", "asc"),
    limit(200) // نجيب آخر 200 رسالة فقط لضمان السرعة
  );

  return onSnapshot(q, (snapshot) => {
    const messages: ChatMessage[] = snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        text: data.text,
        senderId: data.senderId,
        senderName: data.senderName,
        senderRole: data.senderRole,
        receiverId: data.receiverId || "public",
        receiverName: data.receiverName || "الجميع",
        createdAt: data.createdAt,
        status: data.status || "sent",
      };
    });

    // تحديث الكاش المحلي
    messages.forEach((msg) => saveChatMessageLocal(msg));
    callback(messages);
  }, (error) => {
    console.error("Chat subscription error:", error);
  });
}

export async function loadLocalMessages(): Promise<ChatMessage[]> {
  return await getAllChatMessagesLocal();
}

export async function syncChatMessage(message: ChatMessage): Promise<boolean> {
  try {
    await setDoc(doc(db, COLLECTION, message.id), {
      ...message,
      status: "sent",
    });
    await updateChatMessageStatusLocal(message.id, "sent");
    return true;
  } catch (error) {
    console.error("Sync chat message error:", error);
    return false;
  }
}