import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, Bell, BellOff, Check, Pencil, Reply, Send, X } from "lucide-react";
import { RoomChatMessage } from "../../services/listenTogether";

interface LiveChatPanelProps {
  messages: RoomChatMessage[];
  myId: string;
  participantCount: number;
  permission: NotificationPermission;
  isId: boolean;
  onRequestNotificationPermission: () => void;
  onSendMessage: (text: string, replyTo?: RoomChatMessage["replyTo"]) => void;
  onEditMessage: (messageId: string, newText: string) => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const LiveChatPanelInner: React.FC<LiveChatPanelProps> = ({
  messages,
  myId,
  participantCount,
  permission,
  isId,
  onRequestNotificationPermission,
  onSendMessage,
  onEditMessage,
}) => {
  const [chatInput, setChatInput] = useState("");
  const [replyingTo, setReplyingTo] = useState<RoomChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<RoomChatMessage | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef(messages.length);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const scrollToBottom = (smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
    setHasUnreadBelow(false);
    setIsNearBottom(true);
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 90;
    setIsNearBottom(near);
    if (near) setHasUnreadBelow(false);
  };

  useEffect(() => {
    const newArrived = messages.length > prevCountRef.current;
    prevCountRef.current = messages.length;
    if (!newArrived) return;
    const last = messages[messages.length - 1];
    if (isNearBottom || last?.senderId === myId) {
      scrollToBottom(true);
    } else {
      setHasUnreadBelow(true);
    }
  }, [messages.length, isNearBottom, myId]);

  const jumpToMessage = (messageId: string) => {
    const target = document.getElementById(`room-msg-${messageId}`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedId(messageId);
    window.setTimeout(() => setHighlightedId((curr) => (curr === messageId ? null : curr)), 1400);
  };

  const startReply = (msg: RoomChatMessage) => {
    setEditingMsg(null);
    setReplyingTo(msg);
    inputRef.current?.focus();
  };

  const startEdit = (msg: RoomChatMessage) => {
    if (msg.senderId !== myId) return;
    setReplyingTo(null);
    setEditingMsg(msg);
    setChatInput(msg.text);
    inputRef.current?.focus();
  };

  const cancelDraftMode = () => {
    setReplyingTo(null);
    setEditingMsg(null);
    setChatInput("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;

    if (editingMsg) {
      onEditMessage(editingMsg.id, text);
      setEditingMsg(null);
      setChatInput("");
      return;
    }

    const quote = replyingTo
      ? {
          id: replyingTo.id,
          senderName: replyingTo.senderName,
          text: replyingTo.text.slice(0, 72),
        }
      : undefined;

    onSendMessage(text, quote);
    setReplyingTo(null);
    setChatInput("");
  };

  return (
    <div
      className="relative flex flex-col h-[500px] lg:h-[calc(100dvh-160px)] rounded-3xl border overflow-hidden melodra-glass"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 border-b flex items-center justify-between shrink-0"
        style={{ borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
          Live Chat
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
            {participantCount} online
          </span>
          <button
            type="button"
            onClick={onRequestNotificationPermission}
            title={
              permission === "granted"
                ? isId
                  ? "Notifikasi chat aktif"
                  : "Chat notifications enabled"
                : isId
                  ? "Aktifkan notifikasi chat"
                  : "Enable chat notifications"
            }
            aria-label="Notifikasi chat"
            className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
            style={{
              borderColor: "var(--border)",
              color: permission === "granted" ? "var(--accent)" : "var(--text-secondary)",
            }}
          >
            {permission === "granted" ? <Bell size={13} /> : <BellOff size={13} />}
          </button>
        </div>
      </div>

      {/* Scrollable messages */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scroll-smooth p-4 space-y-3"
        style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(148,163,184,0.35) transparent" }}
      >
        {messages.length === 0 ? (
          <p className="text-xs text-center py-8" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Mulai obrolan atau kirim reaksi emoji!" : "Start chatting or send an emoji reaction!"}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === myId;
            const highlighted = highlightedId === m.id;
            return (
              <div
                key={m.id}
                id={`room-msg-${m.id}`}
                className={`group flex flex-col gap-1 transition-colors rounded-2xl ${
                  mine ? "items-end" : "items-start"
                } ${highlighted ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-transparent p-1 -m-1" : ""}`}
              >
                <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--text-secondary)" }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.senderColor }} />
                  <span className="font-semibold">{mine ? (isId ? "Kamu" : "You") : m.senderName}</span>
                  <span>{formatTime(m.sentAt)}</span>
                  {m.edited && <span className="italic opacity-75">({isId ? "diedit" : "edited"})</span>}
                </div>

                <div className={`flex items-center gap-1.5 max-w-[92%] ${mine ? "flex-row-reverse" : "flex-row"}`}>
                  <div
                    className="px-3.5 py-2 rounded-2xl text-xs leading-relaxed break-words"
                    style={{
                      backgroundColor: mine ? "var(--accent)" : "var(--bg)",
                      color: mine ? "var(--accent-ink)" : "var(--text-primary)",
                    }}
                  >
                    {/* Clickable Reply Quote */}
                    {m.replyTo && (
                      <button
                        type="button"
                        onClick={() => jumpToMessage(m.replyTo!.id)}
                        className="mb-1.5 px-2 py-1 rounded-lg border-l-2 text-left block w-full cursor-pointer"
                        style={{
                          backgroundColor: mine ? "rgba(0,0,0,0.12)" : "rgba(128,128,128,0.12)",
                          borderLeftColor: mine ? "var(--accent-ink)" : "var(--accent)",
                        }}
                      >
                        <p className="text-[10px] font-bold opacity-85 truncate">{m.replyTo.senderName}</p>
                        <p className="text-[10px] opacity-75 truncate">{m.replyTo.text}</p>
                      </button>
                    )}

                    <p>{m.text}</p>
                    {m.trackRef && (
                      <p className="mt-1 text-[10px] opacity-75">
                        ♪ {m.trackRef.title} · {m.trackRef.artist}
                      </p>
                    )}
                  </div>

                  {/* Action icons: Reply (all messages), Edit (own messages ONLY) */}
                  <div className="flex items-center gap-0.5 shrink-0 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => startReply(m)}
                      title={isId ? "Balas" : "Reply"}
                      aria-label={isId ? "Balas pesan" : "Reply to message"}
                      className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/10"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Reply size={12} />
                    </button>
                    {mine && (
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        title={isId ? "Edit pesan" : "Edit message"}
                        aria-label={isId ? "Edit pesan" : "Edit message"}
                        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/10"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <Pencil size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Floating ↓ Pesan Baru button when scrolled up */}
      <AnimatePresence>
        {!isNearBottom && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={() => scrollToBottom(true)}
            className="absolute left-1/2 -translate-x-1/2 bottom-[74px] z-20 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shadow-lg cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <ArrowDown size={12} />
            <span>{hasUnreadBelow ? (isId ? "Pesan Baru" : "New Messages") : isId ? "Ke Bawah" : "Latest"}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Reply / Edit Banner */}
      <AnimatePresence>
        {(replyingTo || editingMsg) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="px-3.5 py-2 border-t flex items-center justify-between gap-2 text-xs shrink-0"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
          >
            <div className="min-w-0 flex-1 border-l-2 pl-2.5" style={{ borderColor: "var(--accent)" }}>
              <p className="text-[10px] font-bold" style={{ color: "var(--accent)" }}>
                {editingMsg
                  ? isId
                    ? "Mengedit pesan kamu"
                    : "Editing your message"
                  : isId
                    ? `Membalas ${replyingTo?.senderName}`
                    : `Replying to ${replyingTo?.senderName}`}
              </p>
              <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                {editingMsg ? editingMsg.text : replyingTo?.text}
              </p>
            </div>
            <button
              type="button"
              onClick={cancelDraftMode}
              aria-label="Batal"
              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
              style={{ color: "var(--text-secondary)" }}
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t flex items-center gap-2 shrink-0"
        style={{ borderColor: "var(--border)" }}
      >
        <input
          ref={inputRef}
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder={
            editingMsg
              ? isId
                ? "Ubah pesan..."
                : "Edit message..."
              : isId
                ? "Tulis pesan..."
                : "Write a message..."
          }
          className="flex-1 min-h-[42px] px-3.5 rounded-full border text-xs focus:border-[var(--accent)] focus:outline-none"
          style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
        />
        <button
          type="submit"
          aria-label={editingMsg ? "Simpan" : "Kirim"}
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {editingMsg ? <Check size={16} /> : <Send size={15} />}
        </button>
      </form>
    </div>
  );
};

export const LiveChatPanel = React.memo(LiveChatPanelInner);
