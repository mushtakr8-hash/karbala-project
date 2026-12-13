import { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "../../hooks/useAuth";
import { sendMessage, subscribeToAllMessages, loadLocalMessages } from "../../services/chatService";
import type { ChatMessage, User } from "../../types";
import { Send, Wifi, WifiOff, CheckCheck, Users, User as UserIcon, ArrowRight } from "lucide-react";
import { subscribeToUsers } from "../../services/firestore";

const C = {
  bgCard: "var(--bg-card)",
  bgInput: "var(--bg-input)",
  gold: "var(--gold)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  success: "var(--success)",
  danger: "var(--danger)",
};

const ADMIN_USER: User = {
  code: "admin",
  name: "مدير العمليات (غرفة السيطرة)",
  role: "admin",
  status: "online",
  employeeId: "ADMIN",
  phone: "",
  accumulatedSeconds: 0,
  lastSeenAt: Date.now(),
  active: true,
  createdAt: Date.now(),
};

export default function ChatUI() {
  const { user } = useAuth();
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<"public" | "private">("public");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [agents, setAgents] = useState<User[]>([]);

  // ⚡ تتبع آخر معرف رسالة مقروءة (بدل الوقت)
  const [lastReadPublicId, setLastReadPublicId] = useState<string | null>(null);
  const [lastReadPrivateId, setLastReadPrivateId] = useState<string | null>(null);

  // 1. تحميل المستخدمين
  useEffect(() => {
    const unsub = subscribeToUsers((usersList) => {
      setAgents(usersList.filter((u) => u.role === "agent"));
    });
    return unsub;
  }, []);

  const availableUsers = useMemo(() => {
    if (!user) return [];
    if (user.role === "admin") return agents;
    const otherAgents = agents.filter((u) => String(u.code) !== String(user.code));
    return [ADMIN_USER, ...otherAgents];
  }, [user, agents]);

  // 2. مراقبة النت
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // 3. الاستماع لكل الرسائل
  useEffect(() => {
    loadLocalMessages().then((local) => {
      setAllMessages(local);
      setLoading(false);
    });

    const unsub = subscribeToAllMessages((msgs) => {
      setAllMessages(msgs);
      setLoading(false);
    });

    return unsub;
  }, []);

  // 4. حساب الشعارات (بناءً على الرسائل غير المقروءة)
  const unreadPublic = useMemo(() => {
    if (!user || tab === "public") return 0;
    return allMessages.filter((m) => {
      if (m.receiverId !== "public" && m.receiverId) return false;
      if (String(m.senderId) === String(user.code)) return false;
      if (lastReadPublicId && m.id <= lastReadPublicId) return false;
      return true;
    }).length;
  }, [allMessages, tab, user, lastReadPublicId]);

  const unreadPrivate = useMemo(() => {
    if (!user || (tab === "private" && selectedUser)) return 0;
    return allMessages.filter((m) => {
      if (String(m.receiverId) !== String(user.code)) return false;
      if (String(m.senderId) === String(user.code)) return false;
      if (lastReadPrivateId && m.id <= lastReadPrivateId) return false;
      return true;
    }).length;
  }, [allMessages, tab, selectedUser, user, lastReadPrivateId]);

  // 5. تحديث "آخر مقروء" لما نضغط على تبويب
  useEffect(() => {
    if (tab === "public") {
      const pubMsgs = allMessages.filter(m => (m.receiverId === "public" || !m.receiverId));
      if (pubMsgs.length > 0) setLastReadPublicId(pubMsgs[pubMsgs.length - 1].id);
    } else if (tab === "private" && selectedUser) {
      const privMsgs = allMessages.filter(
        (m) => (String(m.senderId) === String(user?.code) && String(m.receiverId) === String(selectedUser.code)) ||
               (String(m.senderId) === String(selectedUser.code) && String(m.receiverId) === String(user?.code))
      );
      if (privMsgs.length > 0) setLastReadPrivateId(privMsgs[privMsgs.length - 1].id);
    }
  }, [tab, selectedUser, allMessages, user]);

  // 6. الفلترة للعرض
  const displayedMessages = allMessages.filter((m) => {
    if (tab === "public") {
      return m.receiverId === "public" || !m.receiverId;
    } else {
      if (!selectedUser) return false;
      return (
        (String(m.senderId) === String(user?.code) && String(m.receiverId) === String(selectedUser.code)) ||
        (String(m.senderId) === String(selectedUser.code) && String(m.receiverId) === String(user?.code))
      );
    }
  });

  // 7. النزول لآخر رسالة
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [displayedMessages]);

  // 8. إرسال الرسالة
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !user) return;

    const text = inputText.trim();
    setInputText("");

    await sendMessage(
      text,
      String(user.code),
      user.name,
      user.role === "admin" ? "admin" : "agent",
      tab === "public" ? "public" : String(selectedUser?.code),
      tab === "public" ? "الجميع" : selectedUser?.name || "الجميع"
    );
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString("ar-IQ", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // --- واجهة اختيار المستخدم ---
  if (tab === "private" && !selectedUser) {
    return (
      <div style={{ backgroundColor: C.bgCard, borderRadius: "12px", border: `2px solid ${C.border}`, padding: "1rem", height: "calc(100vh - 130px)", overflowY: "auto" }}>
        <h3 style={{ margin: "0 0 1rem 0", color: C.textPrimary, display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Users size={20} color={C.gold} /> اختر شخصاً للدردشة الخاصة
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {availableUsers.map((u) => (
            <button
              key={u.code}
              onClick={() => setSelectedUser(u)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "0.8rem", borderRadius: "8px", border: `1px solid ${C.border}`,
                backgroundColor: C.bgInput, color: C.textPrimary, cursor: "pointer",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <UserIcon size={18} color={C.gold} />
                <span>{u.name} {u.role === 'admin' ? '🏛️' : `(${u.code})`}</span>
              </div>
              <ArrowRight size={16} />
            </button>
          ))}
          {availableUsers.length === 0 && <p style={{ color: C.textMuted }}>لا توجد جهات متاحة.</p>}
        </div>
        <button
          onClick={() => setTab("public")}
          style={{ marginTop: "1rem", width: "100%", padding: "0.8rem", background: "transparent", border: `1px solid ${C.border}`, color: C.textPrimary, borderRadius: "8px", cursor: "pointer" }}
        >
          العودة للدردشة العامة
        </button>
      </div>
    );
  }

  // --- واجهة الدردشة الرئيسية ---
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 130px)", backgroundColor: C.bgCard, borderRadius: "12px", border: `2px solid ${C.border}`, overflow: "hidden" }}>
      
      <div style={{ borderBottom: `2px solid ${C.border}`, backgroundColor: "rgba(201, 162, 39, 0.05)" }}>
        <div style={{ padding: "0.75rem 1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: "800", color: C.textPrimary }}>
            {tab === "public" ? "💬 غرفة السيطرة العامة" : `💬 دردشة خاصة مع: ${selectedUser?.name}`}
          </h3>
          <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.75rem", fontWeight: "700", color: isOnline ? C.success : C.danger }}>
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
          </div>
        </div>

        <div style={{ display: "flex" }}>
          <button
            onClick={() => setTab("public")}
            style={{ flex: 1, padding: "0.5rem", background: tab === "public" ? C.bgInput : "transparent", border: "none", borderTop: `2px solid ${tab === "public" ? C.gold : "transparent"}`, color: tab === "public" ? C.gold : C.textMuted, fontWeight: "700", cursor: "pointer", position: "relative" }}
          >
            عامة
            {unreadPublic > 0 && tab !== "public" && (
              <span style={{ position: "absolute", top: "4px", right: "10px", backgroundColor: C.danger, color: "#fff", borderRadius: "50%", padding: "2px 6px", fontSize: "0.6rem" }}>{unreadPublic}</span>
            )}
          </button>
          <button
            onClick={() => { setTab("private"); setSelectedUser(null); }}
            style={{ flex: 1, padding: "0.5rem", background: tab === "private" ? C.bgInput : "transparent", border: "none", borderTop: `2px solid ${tab === "private" ? C.gold : "transparent"}`, color: tab === "private" ? C.gold : C.textMuted, fontWeight: "700", cursor: "pointer", position: "relative" }}
          >
            خاصة
            {unreadPrivate > 0 && (
              <span style={{ position: "absolute", top: "4px", right: "10px", backgroundColor: C.danger, color: "#fff", borderRadius: "50%", padding: "2px 6px", fontSize: "0.6rem" }}>{unreadPrivate}</span>
            )}
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.6rem", backgroundColor: "rgba(0,0,0,0.1)" }}>
        {loading ? (
          <div style={{ textAlign: "center", color: C.textMuted, marginTop: "2rem" }}>جارٍ التحميل...</div>
        ) : displayedMessages.length === 0 ? (
          <div style={{ textAlign: "center", color: C.textMuted, marginTop: "2rem" }}>لا توجد رسائل بعد.</div>
        ) : (
          displayedMessages.map((msg) => {
            const isMe = String(msg.senderId) === String(user?.code);
            const isAdmin = msg.senderRole === "admin";
            return (
              <div key={msg.id} style={{ alignSelf: isMe ? "flex-end" : "flex-start", maxWidth: "85%", display: "flex", flexDirection: "column", alignItems: isMe ? "flex-end" : "flex-start" }}>
                {!isMe && (
                  <span style={{ fontSize: "0.65rem", color: isAdmin ? C.gold : C.textSecondary, marginBottom: "0.2rem", fontWeight: "700" }}>
                    {msg.senderName} {isAdmin && "🏛️"}
                  </span>
                )}
                <div style={{ backgroundColor: isMe ? (isAdmin ? C.gold : "#005C4B") : C.bgInput, color: isMe ? (isAdmin ? "#000" : "#FFF") : C.textPrimary, padding: "0.5rem 0.8rem", borderRadius: "12px", borderTopRightRadius: isMe ? "2px" : "12px", borderTopLeftRadius: isMe ? "12px" : "2px", border: isMe ? "none" : `1px solid ${C.border}` }}>
                  <p style={{ margin: 0, fontSize: "0.85rem" }}>{msg.text}</p>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.3rem", marginTop: "0.2rem", opacity: 0.7 }}>
                    <span style={{ fontSize: "0.6rem" }}>{formatTime(msg.createdAt)}</span>
                    {isMe && msg.status === "sent" && <CheckCheck size={14} />}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} style={{ padding: "0.75rem", borderTop: `2px solid ${C.border}`, display: "flex", gap: "0.5rem", backgroundColor: C.bgCard }}>
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="اكتب رسالة..."
          style={{ flex: 1, backgroundColor: C.bgInput, border: `2px solid ${C.border}`, borderRadius: "24px", padding: "0.7rem 1rem", color: C.textPrimary, fontSize: "0.9rem", outline: "none" }}
        />
        <button type="submit" disabled={!inputText.trim()} style={{ width: "44px", height: "44px", borderRadius: "50%", border: "none", backgroundColor: C.gold, color: "#0A1420", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", opacity: inputText.trim() ? 1 : 0.5 }}>
          <Send size={20} style={{ transform: "rotate(180deg)" }} />
        </button>
      </form>
    </div>
  );
}