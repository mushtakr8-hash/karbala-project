import { useState, useEffect, useMemo } from "react";
import { useAuth } from "./useAuth";
import { subscribeToAllMessages } from "../services/chatService";
import type { ChatMessage } from "../types";

export function useUnreadChatCount() {
  const { user } = useAuth();
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    const unsub = subscribeToAllMessages((msgs) => {
      setAllMessages(msgs);
    });
    return unsub;
  }, []);

  const unreadCount = useMemo(() => {
    if (!user) return 0;

    const lastReadPublic = localStorage.getItem("lastReadPublicId");
    const lastReadPrivateMap: Record<string, string | null> = JSON.parse(
      localStorage.getItem("lastReadPrivateMap") || "{}"
    );

    let count = 0;

    allMessages.forEach((m) => {
      // رسائلي أنا ما تنحسب
      if (String(m.senderId) === String(user.code)) return;

      // رسالة عامة
      if (m.receiverId === "public" || !m.receiverId) {
        if (!lastReadPublic || m.id > lastReadPublic) count++;
        return;
      }

      // رسالة خاصة لي
      if (String(m.receiverId) === String(user.code)) {
        const senderCode = String(m.senderId);
        const lastRead = lastReadPrivateMap[senderCode];
        if (!lastRead || m.id > lastRead) count++;
      }
    });

    return count;
  }, [allMessages, user]);

  return unreadCount;
}