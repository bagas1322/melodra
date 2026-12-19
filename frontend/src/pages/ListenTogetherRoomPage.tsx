import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  Copy,
  ListPlus,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FORMAT_DURATION } from "../data/constants";
import { searchTracks } from "../services/api";
import {
  connectToRoom,
  RoomChatMessage,
  RoomConnection,
  RoomParticipant,
  RoomQueueItem,
  RoomReaction,
  saveRecentRoom,
} from "../services/listenTogether";
import { useMelodra } from "../store/useMelodraStore";
import { Track } from "../types/music";
import { ModalSheet } from "../components/common/ModalSheet";

type MobileTab = "player" | "queue" | "chat";

const REACTIONS = ["❤️", "🔥", "🎶", "✨"];

export const ListenTogetherRoomPage: React.FC = () => {
  const { roomId = "MELO26" } = useParams<{ roomId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    profile,
    settings,
    playTrack,
    togglePlay,
    seek,
    playNext,
    playPrev,
    createPlaylist,
    addTrackToPlaylist,
    showToast,
  } = useMelodra();
  const isId = settings.language === "id";

  const code = roomId.toUpperCase();
  const roomName = searchParams.get("name") || (isId ? `Ruang #${code}` : `Room #${code}`);
  const roomMode = searchParams.get("mode") === "host" ? "host" : "collab";
  const isHost = searchParams.get("host") === "1";

  const myId = useMemo(() => `u_${Math.random().toString(36).slice(2, 9)}`, []);
  const myName = profile.name || "Tamu Melodra";
  const myColor = profile.avatarColor || "#4A6B5D";

  const [transport, setTransport] = useState<"supabase" | "broadcast">("broadcast");
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [roomQueue, setRoomQueue] = useState<RoomQueueItem[]>([]);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<RoomReaction[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [mobileTab, setMobileTab] = useState<MobileTab>("player");

  // Quick Add Song modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);

  const connRef = useRef<RoomConnection | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const suppressSyncRef = useRef(false);

  useEffect(() => {
    saveRecentRoom({ id: code, name: roomName, mode: roomMode, createdAt: Date.now() });
    const me: RoomParticipant = { id: myId, name: myName, avatarColor: myColor, isHost, lastSeen: Date.now() };
    const conn = connectToRoom(
      code,
      me,
      (ev) => {
        if (
          (ev.type === "play" || ev.type === "pause" || ev.type === "seek" || ev.type === "changeTrack") &&
          ev.senderId === myId
        ) {
          return;
        }
        if (ev.type === "play") {
          suppressSyncRef.current = true;
          seek(ev.position);
          if (!isPlaying) togglePlay();
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "pause") {
          suppressSyncRef.current = true;
          if (isPlaying) togglePlay();
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "seek") {
          suppressSyncRef.current = true;
          seek(ev.position);
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "changeTrack") {
          suppressSyncRef.current = true;
          void playTrack(ev.track, [ev.track, ...roomQueue.map((q) => q.track)]);
          window.setTimeout(() => { suppressSyncRef.current = false; }, 350);
        } else if (ev.type === "addQueueItem") {
          setRoomQueue((prev) =>
            prev.some((q) => q.id === ev.item.id) ? prev : [...prev, ev.item]
          );
        } else if (ev.type === "sendMessage") {
          setMessages((prev) =>
            prev.some((m) => m.id === ev.message.id) ? prev : [...prev, ev.message]
          );
        } else if (ev.type === "sendReaction") {
          setFloatingReactions((prev) => [...prev.slice(-10), ev.reaction]);
          window.setTimeout(() => {
            setFloatingReactions((prev) => prev.filter((r) => r.id !== ev.reaction.id));
          }, 2600);
        }
      },
      (list) => setParticipants(list)
    );
    connRef.current = conn;
    setTransport(conn.transport);
    return () => {
      conn.disconnect();
      connRef.current = null;
    };
  }, [code, myId, myName, myColor, isHost, roomName, roomMode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/room/${code}?name=${encodeURIComponent(roomName)}&mode=${roomMode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(isId ? `Tautan ruang #${code} disalin` : `Room #${code} link copied`);
    } catch {
      showToast(`#${code}`);
    }
  };

  const handleTogglePlaySync = () => {
    if (roomMode === "host" && !isHost) {
      showToast(isId ? "Hanya host yang mengontrol pemutaran" : "Only the host controls playback");
      return;
    }
    const nextPlaying = !isPlaying;
    togglePlay();
    if (!suppressSyncRef.current) {
      connRef.current?.send({
        type: nextPlaying ? "play" : "pause",
        position: currentTime,
        senderId: myId,
        at: Date.now(),
      });
    }
  };

  const handleSeekSync = (pos: number) => {
    seek(pos);
    connRef.current?.send({ type: "seek", position: pos, senderId: myId, at: Date.now() });
  };

  const handlePlayTrackInRoom = (tr: Track) => {
    void playTrack(tr, [tr, ...roomQueue.map((q) => q.track)]);
    connRef.current?.send({
      type: "changeTrack",
      track: tr,
      position: 0,
      senderId: myId,
      at: Date.now(),
    });
  };

  const handleAddTrackToQueue = (tr: Track) => {
    const item: RoomQueueItem = {
      id: `rq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      track: tr,
      addedBy: myName,
      addedByColor: myColor,
      addedAt: Date.now(),
    };
    setRoomQueue((prev) => [...prev, item]);
    connRef.current?.send({ type: "addQueueItem", item, senderId: myId });
    showToast(isId ? `"${tr.title}" ditambahkan ke ruang` : `Added "${tr.title}" to room`);
    if (!currentTrack) {
      handlePlayTrackInRoom(tr);
    }
  };

  const handleSaveBlend = () => {
    const allTracks = [
      ...(currentTrack ? [currentTrack] : []),
      ...roomQueue.map((q) => q.track),
    ].filter((tr, idx, arr) => arr.findIndex((x) => x.id === tr.id) === idx);
    if (allTracks.length === 0) {
      showToast(isId ? "Belum ada lagu di ruang ini" : "No tracks in this room yet");
      return;
    }
    const created = createPlaylist(
      `Blend · ${roomName}`,
      isId ? `Playlist kolaborasi dari ruang #${code}` : `Collaborative blend from room #${code}`
    );
    allTracks.forEach((tr) => addTrackToPlaylist(created.id, tr));
    showToast(isId ? "Disimpan ke Pustaka sebagai Blend" : "Saved to Library as Blend");
    navigate(`/playlist/${created.id}`);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    const msg: RoomChatMessage = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      senderId: myId,
      senderName: myName,
      senderColor: myColor,
      text,
      sentAt: Date.now(),
      trackRef: currentTrack ? { title: currentTrack.title, artist: currentTrack.artist } : undefined,
    };
    setMessages((prev) => [...prev, msg]);
    connRef.current?.send({ type: "sendMessage", message: msg });
    setChatInput("");
  };

  const handleReaction = (emoji: string) => {
    const reaction: RoomReaction = {
      id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      emoji,
      senderName: myName,
      createdAt: Date.now(),
    };
    setFloatingReactions((prev) => [...prev.slice(-10), reaction]);
    connRef.current?.send({ type: "sendReaction", reaction });
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 2600);
  };

  const handleQuickSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const results = await searchTracks(searchQuery.trim(), 10);
      setSearchResults(results);
    } finally {
      setSearching(false);
    }
  };

  const safeDur = duration > 0 ? duration : currentTrack?.duration || 1;
  const pct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

  const renderPlayerCard = () => (
    <div
      className="relative p-5 rounded-3xl border space-y-4 overflow-hidden melodra-glass"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
    >
      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none absolute right-4 bottom-20 z-20 flex flex-col items-center gap-1">
        <AnimatePresence>
          {floatingReactions.map((r) => (
            <motion.span
              key={r.id}
              initial={{ opacity: 0, y: 18, scale: 0.7 }}
              animate={{ opacity: 1, y: -42, scale: 1.25 }}
              exit={{ opacity: 0, y: -76, scale: 0.9 }}
              transition={{ duration: 1.8, ease: "easeOut" }}
              className="text-2xl drop-shadow"
            >
              {r.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-4">
        <div
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border shrink-0 bg-black/20 flex items-center justify-center"
          style={{ borderColor: "var(--border)" }}
        >
          {currentTrack?.cover ? (
            <img src={currentTrack.cover} alt={currentTrack.title} className="w-full h-full object-cover" />
          ) : (
            <Radio size={28} style={{ color: "var(--text-secondary)" }} />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            LIVE · {transport === "supabase" ? "Cloud" : "Local Sync"}
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold truncate" style={{ color: "var(--text-primary)" }}>
            {currentTrack?.title || (isId ? "Belum ada lagu diputar" : "No track playing")}
          </h2>
          <p className="text-sm truncate" style={{ color: "var(--text-secondary)" }}>
            {currentTrack?.artist || (isId ? "Tambahkan lagu ke ruang untuk mulai" : "Add a track to start")}
          </p>
        </div>
      </div>

      {/* Synced progress bar */}
      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={safeDur}
          value={Math.min(currentTime, safeDur)}
          onChange={(e) => handleSeekSync(Number(e.target.value))}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(90deg, var(--accent) ${pct}%, var(--border) ${pct}%)`,
          }}
        />
        <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: "var(--text-secondary)" }}>
          <span>{FORMAT_DURATION(currentTime)}</span>
          <span>{FORMAT_DURATION(safeDur)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {REACTIONS.map((emoji) => (
            <motion.button
              key={emoji}
              type="button"
              whileTap={{ scale: 0.85 }}
              onClick={() => handleReaction(emoji)}
              className="w-9 h-9 rounded-full border flex items-center justify-center text-base cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
            >
              {emoji}
            </motion.button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={playPrev}
            aria-label="Sebelumnya"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            onClick={handleTogglePlaySync}
            aria-label={isPlaying ? "Jeda" : "Putar"}
            className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer shadow-lg"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button
            type="button"
            onClick={playNext}
            aria-label="Berikutnya"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <SkipForward size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  const renderQueuePanel = () => (
    <div
      className="p-4 sm:p-5 rounded-3xl border space-y-3 melodra-glass"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Antrean Kolaborasi" : "Collaborative Queue"} ({roomQueue.length})
          </h3>
          <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Semua peserta bisa menambah lagu" : "Everyone can add songs"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveBlend}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full border text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <Sparkles size={13} />
            <span>{isId ? "Simpan Blend" : "Save Blend"}</span>
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Plus size={14} />
            <span>{isId ? "Tambah Lagu" : "Add Song"}</span>
          </button>
        </div>
      </div>

      {roomQueue.length === 0 ? (
        <p className="text-xs py-6 text-center" style={{ color: "var(--text-secondary)" }}>
          {isId ? "Belum ada lagu di antrean ruang. Tekan Tambah Lagu!" : "Queue is empty. Tap Add Song!"}
        </p>
      ) : (
        <div className="space-y-2 max-h-[340px] overflow-y-auto no-scrollbar">
          {roomQueue.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePlayTrackInRoom(item.track)}
              className="w-full p-2.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer hover:opacity-90"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
            >
              <img src={item.track.cover} alt={item.track.title} className="w-11 h-11 rounded-xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {item.track.title}
                </p>
                <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                  {item.track.artist}
                </p>
              </div>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 border"
                style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.addedByColor }} />
                {isId ? `Oleh ${item.addedBy}` : `By ${item.addedBy}`}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const renderChatPanel = () => (
    <div
      className="flex flex-col h-[500px] lg:h-[calc(100dvh-160px)] rounded-3xl border overflow-hidden melodra-glass"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
    >
      <div className="px-4 py-3 border-b flex items-center justify-between shrink-0" style={{ borderColor: "var(--border)" }}>
        <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Live Chat" : "Live Chat"}
        </h3>
        <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
          {participants.length} {isId ? "online" : "online"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
        {messages.length === 0 ? (
          <p className="text-xs text-center py-8" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Mulai obrolan atau kirim reaksi emoji!" : "Start chatting or send an emoji reaction!"}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === myId;
            return (
              <div key={m.id} className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--text-secondary)" }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.senderColor }} />
                  <span>{m.senderName}</span>
                </div>
                <div
                  className="max-w-[85%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed"
                  style={{
                    backgroundColor: mine ? "var(--accent)" : "var(--bg)",
                    color: mine ? "var(--accent-ink)" : "var(--text-primary)",
                  }}
                >
                  <p>{m.text}</p>
                  {m.trackRef && (
                    <p className="mt-1 text-[10px] opacity-75">
                      ♪ {m.trackRef.title} · {m.trackRef.artist}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      <form onSubmit={handleSendMessage} className="p-3 border-t flex items-center gap-2 shrink-0" style={{ borderColor: "var(--border)" }}>
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder={isId ? "Tulis pesan..." : "Write a message..."}
          className="flex-1 min-h-[42px] px-3.5 rounded-full border text-xs focus:border-[var(--accent)] focus:outline-none"
          style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
        />
        <button
          type="submit"
          aria-label="Kirim"
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 space-y-4"
    >
      {/* Room Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/listen-together")}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <ChevronLeft size={19} />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold truncate" style={{ color: "var(--text-primary)" }}>
              {roomName}
            </h1>
            <p className="text-xs font-mono" style={{ color: "var(--text-secondary)" }}>
              #{code} · {participants.length} {isId ? "pendengar" : "listening"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Participant avatars */}
          <div className="flex -space-x-2">
            {participants.slice(0, 4).map((p) => (
              <span
                key={p.id}
                title={p.name}
                className="w-7 h-7 rounded-full border-2 flex items-center justify-center text-[10px] font-bold text-white"
                style={{ backgroundColor: p.avatarColor, borderColor: "var(--bg)" }}
              >
                {p.name.slice(0, 1).toUpperCase()}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full border text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <Copy size={13} />
            <span>{isId ? "Salin Link" : "Copy Link"}</span>
          </button>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden flex p-1 rounded-full border" style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}>
        {(
          [
            { id: "player", label: isId ? "Pemutar" : "Player" },
            { id: "queue", label: isId ? `Antrean (${roomQueue.length})` : `Queue (${roomQueue.length})` },
            { id: "chat", label: "Chat" },
          ] as { id: MobileTab; label: string }[]
        ).map((tab) => {
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className="relative flex-1 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer"
              style={{ color: active ? "var(--accent-ink)" : "var(--text-secondary)" }}
            >
              {active && (
                <motion.span
                  layoutId="room-mobile-tab"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--accent)" }}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop 2-Column Split / Mobile Tabbed */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {renderPlayerCard()}
          {renderQueuePanel()}
        </div>
        <div className="lg:col-span-5">{renderChatPanel()}</div>
      </div>

      <div className="lg:hidden space-y-4">
        {mobileTab === "player" && renderPlayerCard()}
        {mobileTab === "queue" && renderQueuePanel()}
        {mobileTab === "chat" && renderChatPanel()}
      </div>

      {/* Quick Search Modal to Add Tracks to Room */}
      <ModalSheet
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={isId ? "Tambah Lagu ke Ruang" : "Add Song to Room"}
      >
        <div className="space-y-3">
          <form onSubmit={(e) => void handleQuickSearch(e)} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-secondary)" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isId ? "Cari judul atau artis..." : "Search title or artist..."}
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border text-xs focus:border-[var(--accent)] focus:outline-none"
                style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {searching ? "..." : isId ? "Cari" : "Search"}
            </button>
          </form>

          <div className="space-y-2 max-h-[300px] overflow-y-auto no-scrollbar">
            {searchResults.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => handleAddTrackToQueue(tr)}
                className="w-full p-2 rounded-xl border flex items-center gap-3 text-left cursor-pointer hover:opacity-90"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
              >
                <img src={tr.cover} alt={tr.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                    {tr.title}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                    {tr.artist}
                  </p>
                </div>
                <ListPlus size={16} style={{ color: "var(--accent)" }} />
              </button>
            ))}
          </div>
        </div>
      </ModalSheet>
    </motion.div>
  );
};
