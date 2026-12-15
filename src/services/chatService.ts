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
    status: "sent",
  };

  try {
    await setDoc(doc(db, COLLECTION, messageId), message);
    return true;
  } catch (error) {
    console.error("Send message error:", error);
    return false;
  }
}

// ═══════════════════════════════════════════
// ⚡ الاستماع لكل الرسائل (فوري بدون تأخير)
// ═══════════════════════════════════════════
export function subscribeToAllMessages(
  callback: (messages: ChatMessage[]) => void
): () => void {
  const q = query(
    collection(db, COLLECTION),
    orderBy("createdAt", "asc"),
    limit(200)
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

    callback(messages);
  }, (error) => {
    console.error("Chat subscription error:", error);
  });
}

// ═══════════════════════════════════════════
// ⚡ تحميل الرسائل المحلية (اختياري)
// ═══════════════════════════════════════════
export async function loadLocalMessages(): Promise<ChatMessage[]> {
  return [];
}export async function syncChatMessage(message: ChatMessage): Promise<boolean> {
  try {
    await setDoc(doc(db, COLLECTION, message.id), {
      ...message,
      status: "sent",
    });
    return true;
  } catch (error) {
    console.error("Sync chat message error:", error);
    return false;
  }
}import { deleteDoc, getDocs, where, writeBatch } from "firebase/firestore";

// ═══════════════════════════════════════════
// ⚡ مسح المحادثة (للأدمن فقط)
// ═══════════════════════════════════════════
export async function clearConversation(
  type: "public" | "private",
  userId: string,
  targetId?: string
): Promise<boolean> {
  try {
    let q;
    if (type === "public") {
      q = query(collection(db, COLLECTION), where("receiverId", "==", "public"));
    } else {
      if (!targetId) return false;
      // نجيب كل الرسائل بين الطرفين (نستخدم query بدون where عشان ما يحتاج composite index)
      const allSnap = await getDocs(query(collection(db, COLLECTION)));
      const batch = writeBatch(db);
      let count = 0;

      allSnap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const isBetween =
          (String(data.senderId) === String(userId) && String(data.receiverId) === String(targetId)) ||
          (String(data.senderId) === String(targetId) && String(data.receiverId) === String(userId));

        if (isBetween) {
          batch.delete(docSnap.ref);
          count++;
        }
      });

      if (count > 0) await batch.commit();
      return true;
    }

    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
    return true;
  } catch (error) {
    console.error("Clear conversation error:", error);
    return false;
  }
}