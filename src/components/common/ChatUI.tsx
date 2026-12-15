import { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "../../hooks/useAuth";
import { sendMessage, subscribeToAllMessages, clearConversation } from "../../services/chatService";
import type { ChatMessage, User } from "../../types";
import { Send, Wifi, WifiOff, CheckCheck, Users, User as UserIcon, ArrowRight, Trash2, Clock } from "lucide-react";
import { subscribeToUsers } from "../../services/firestore";
import toast from "react-hot-toast";

const C = {
  bgCard: "var(--bg-card)",
  bgInput: "var(--bg-input)",
  gold: "var(--gold)",
  goldLight: "var(--gold-light)",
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

  const [lastReadPublicId, setLastReadPublicId] = useState<string | null>(
    () => localStorage.getItem("lastReadPublicId")
  );
  const [lastReadPrivateMap, setLastReadPrivateMap] = useState<Record<string, string | null>>(
    () => JSON.parse(localStorage.getItem("lastReadPrivateMap") || "{}")
  );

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

  // 3. الاستماع الفوري
  useEffect(() => {
    const unsub = subscribeToAllMessages((msgs) => {
      setAllMessages(msgs);
      setLoading(false);
    });
    return unsub;
  }, []);

  // 4. حساب الشعارات
  const unreadCounts = useMemo(() => {
    if (!user) return { public: 0, private: {} as Record<string, number>, totalPrivate: 0 };

    let publicCount = 0;
    const privateCounts: Record<string, number> = {};
    let totalPrivate = 0;

    const isPublicOpen = tab === "public";

    allMessages.forEach((m) => {
      if (String(m.senderId) === String(user.code)) return;

      if (m.receiverId === "public" || !m.receiverId) {
        if (!isPublicOpen && lastReadPublicId && m.id > lastReadPublicId) {
          publicCount++;
        }
        return;
      }

      if (String(m.receiverId) === String(user.code)) {
        const senderCode = String(m.senderId);
        const isChatOpen = tab === "private" && selectedUser && String(selectedUser.code) === senderCode;
        if (isChatOpen) return;

        const lastRead = lastReadPrivateMap[senderCode];
        if (!lastRead || m.id > lastRead) {
          privateCounts[senderCode] = (privateCounts[senderCode] || 0) + 1;
          totalPrivate++;
        }
      }
    });

    return { public: publicCount, private: privateCounts, totalPrivate };
  }, [allMessages, tab, selectedUser, user, lastReadPublicId, lastReadPrivateMap]);

  // 5. الفلترة للعرض
  const displayedMessages = useMemo(() => {
    return allMessages.filter((m) => {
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
  }, [allMessages, tab, selectedUser, user]);

  // 6. النزول لآخر رسالة وتحديث وقت القراءة
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

    if (displayedMessages.length > 0) {
      const lastMsg = displayedMessages[displayedMessages.length - 1];
      if (tab === "public") {
        setLastReadPublicId(lastMsg.id);
        localStorage.setItem("lastReadPublicId", lastMsg.id);
      } else if (tab === "private" && selectedUser) {
        const code = String(selectedUser.code);
        const updated = { ...lastReadPrivateMap, [code]: lastMsg.id };
        setLastReadPrivateMap(updated);
        localStorage.setItem("lastReadPrivateMap", JSON.stringify(updated));
      }
    }
  }, [displayedMessages, tab, selectedUser]);

  // 7. إرسال الرسالة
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

  // 8. مسح المحادثة (للأدمن فقط)
  const handleClear = async () => {
    if (!user || user.role !== "admin") return;
    if (!confirm("هل أنت متأكد من مسح هذه المحادثة بالكامل؟")) return;

    const success = await clearConversation(
      tab === "public" ? "public" : "private",
      String(user.code),
      tab === "private" && selectedUser ? String(selectedUser.code) : undefined
    );

    if (success) toast.success("تم مسح المحادثة");
    else toast.error("فشل المسح");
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
          {availableUsers.map((u) => {
            const unread = unreadCounts.private[String(u.code)] || 0;
            return (
              <button
                key={u.code}
                onClick={() => setSelectedUser(u)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "0.8rem", borderRadius: "8px",
                  border: unread > 0 ? `2px solid ${C.danger}` : `1px solid ${C.border}`,
                  backgroundColor: unread > 0 ? "rgba(220, 38, 38, 0.1)" : C.bgInput,
                  color: C.textPrimary, cursor: "pointer",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <UserIcon size={18} color={unread > 0 ? C.danger : C.gold} />
                  <span style={{ fontWeight: unread > 0 ? "800" : "400" }}>
                    {u.name} {u.role === 'admin' ? '🏛️' : `(${u.code})`}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {unread > 0 && (
                    <span style={{ backgroundColor: C.danger, color: "#fff", borderRadius: "50%", padding: "2px 8px", fontSize: "0.7rem", fontWeight: "bold" }}>
                      {unread}
                    </span>
                  )}
                  <ArrowRight size={16} />
                </div>
              </button>
            );
          })}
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
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            {user?.role === "admin" && (
              <button
                onClick={handleClear}
                title="مسح المحادثة"
                style={{ background: "rgba(220,38,38,0.1)", border: `1px solid ${C.danger}`, color: C.danger, padding: "0.3rem 0.5rem", borderRadius: "6px", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.7rem" }}
              >
                <Trash2 size={14} /> مسح
              </button>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.75rem", fontWeight: "700", color: isOnline ? C.success : C.danger }}>
              {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
            </div>
          </div>
        </div>

        <div style={{ display: "flex" }}>
          <button
            onClick={() => { setTab("public"); setSelectedUser(null); }}
            style={{ flex: 1, padding: "0.5rem", background: tab === "public" ? C.bgInput : "transparent", border: "none", borderTop: `2px solid ${tab === "public" ? C.gold : "transparent"}`, color: tab === "public" ? C.gold : C.textMuted, fontWeight: "700", cursor: "pointer", position: "relative" }}
          >
            عامة
            {unreadCounts.public > 0 && tab !== "public" && (
              <span style={{ position: "absolute", top: "4px", right: "10px", backgroundColor: C.danger, color: "#fff", borderRadius: "50%", padding: "2px 6px", fontSize: "0.6rem" }}>{unreadCounts.public}</span>
            )}
          </button>
          <button
            onClick={() => { setTab("private"); setSelectedUser(null); }}
            style={{ flex: 1, padding: "0.5rem", background: tab === "private" ? C.bgInput : "transparent", border: "none", borderTop: `2px solid ${tab === "private" ? C.gold : "transparent"}`, color: tab === "private" ? C.gold : C.textMuted, fontWeight: "700", cursor: "pointer", position: "relative" }}
          >
            خاصة
            {unreadCounts.totalPrivate > 0 && tab !== "private" && (
              <span style={{ position: "absolute", top: "4px", right: "10px", backgroundColor: C.danger, color: "#fff", borderRadius: "50%", padding: "2px 6px", fontSize: "0.6rem" }}>{unreadCounts.totalPrivate}</span>
            )}
          </button>
        </div>
      </div>

      {/* ⚡ جسم الدردشة مع الستايل الجديد */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1.5rem 1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.4rem",
          backgroundColor: "var(--bg-dark)",
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.03) 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }}
      >
        {loading ? (
          <div style={{ textAlign: "center", color: C.textMuted, marginTop: "2rem" }}>جارٍ التحميل...</div>
        ) : displayedMessages.length === 0 ? (
          <div style={{ textAlign: "center", color: C.textMuted, marginTop: "2rem" }}>لا توجد رسائل بعد.</div>
        ) : (
          displayedMessages.map((msg, index) => {
            const isMe = String(msg.senderId) === String(user?.code);
            const isAdmin = msg.senderRole === "admin";
            const prevMsg = index > 0 ? displayedMessages[index - 1] : null;
            const isConsecutive = prevMsg && String(prevMsg.senderId) === String(msg.senderId);

            return (
              <div
                key={msg.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: isMe ? "flex-end" : "flex-start",
                  marginTop: isConsecutive ? "0" : "0.5rem",
                }}
              >
                {/* اسم المرسل (فقط للطرف الثاني وفي أول رسالة من تسلسل) */}
                {!isMe && !isConsecutive && (
                  <span
                    style={{
                      fontSize: "0.7rem",
                      color: isAdmin ? C.gold : C.textSecondary,
                      marginBottom: "0.2rem",
                      marginRight: "0.3rem",
                      fontWeight: "700",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.2rem",
                    }}
                  >
                    {isAdmin && "🏛️"} {msg.senderName}
                  </span>
                )}

                {/* الفقاعة */}
                <div
                  style={{
                    maxWidth: "75%",
                    minWidth: "60px",
                    backgroundColor: isMe
                      ? isAdmin
                        ? C.gold
                        : "#075E54" // أخضر واتساب
                      : "var(--bg-secondary)",
                    color: isMe
                      ? isAdmin
                        ? "#0A1420"
                        : "#FFFFFF"
                      : C.textPrimary,
                    padding: "0.5rem 0.75rem 0.35rem 0.75rem",
                    borderRadius: "14px",
                    borderTopRightRadius: isMe ? "14px" : (isConsecutive ? "14px" : "14px"),
                    borderTopLeftRadius: !isMe ? "14px" : (isConsecutive ? "14px" : "14px"),
                    borderBottomRightRadius: isMe ? "4px" : "14px",
                    borderBottomLeftRadius: !isMe ? "4px" : "14px",
                    border: isMe ? "none" : `1px solid ${C.border}`,
                    boxShadow: isMe
                      ? "0 2px 4px rgba(0,0,0,0.2)"
                      : "0 1px 2px rgba(0,0,0,0.1)",
                    position: "relative",
                    direction: "rtl",
                  }}
                >
                  {/* نص الرسالة */}
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.9rem",
                      lineHeight: "1.5",
                      wordBreak: "break-word",
                      whiteSpace: "pre-wrap",
                      color: isMe ? (isAdmin ? "#0A1420" : "#FFFFFF") : C.textPrimary,
                    }}
                  >
                    {msg.text}
                  </p>

                  {/* الوقت + علامة القراءة */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: "0.25rem",
                      marginTop: "0.15rem",
                      opacity: 0.7,
                    }}
                  >
                    <span style={{ fontSize: "0.6rem", fontWeight: "600" }}>
                      {formatTime(msg.createdAt)}
                    </span>
                    {isMe && (
                      <>
                        {msg.status === "sending" && <Clock size={12} />}
                        {msg.status === "sent" && (
                          <CheckCheck
                            size={14}
                            style={{ color: isMe ? (isAdmin ? "#0A1420" : "#53BDEB") : C.textMuted }}
                          />
                        )}
                        {msg.status === "failed" && <span style={{ color: "#FF4444", fontSize: "0.7rem" }}>!</span>}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* حقل الإرسال */}
      <form
        onSubmit={handleSend}
        style={{
          padding: "0.75rem",
          borderTop: `2px solid ${C.border}`,
          display: "flex",
          gap: "0.5rem",
          backgroundColor: C.bgCard,
          alignItems: "center",
        }}
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="اكتب رسالة..."
          style={{
            flex: 1,
            backgroundColor: C.bgInput,
            border: `2px solid ${C.border}`,
            borderRadius: "24px",
            padding: "0.75rem 1rem",
            color: C.textPrimary,
            fontSize: "0.9rem",
            outline: "none",
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            transition: "border-color 0.2s",
          }}
          onFocus={(e) => e.target.style.borderColor = C.gold}
          onBlur={(e) => e.target.style.borderColor = C.border}
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          style={{
            width: "46px",
            height: "46px",
            borderRadius: "50%",
            border: "none",
            backgroundColor: C.gold,
            color: "#0A1420",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: inputText.trim() ? "pointer" : "not-allowed",
            opacity: inputText.trim() ? 1 : 0.5,
            transition: "all 0.2s",
            flexShrink: 0,
            boxShadow: inputText.trim() ? "0 4px 12px rgba(201, 162, 39, 0.4)" : "none",
          }}
        >
          <Send size={20} style={{ transform: "rotate(180deg)" }} />
        </button>
      </form>
    </div>
  );
}