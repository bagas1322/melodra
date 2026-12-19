import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellOff,
  ChevronLeft,
  Copy,
  ListPlus,
  Pause,
  Play,
  Radio,
  Search,
  Send,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FORMAT_DURATION } from "../data/constants";
import { useChatNotifications } from "../hooks/useChatNotifications";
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
import { BlendPreviewCard } from "../components/room/BlendPreviewCard";
import { CollaborativeQueue } from "../components/room/CollaborativeQueue";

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
    playlists,
    profile,
    settings,
    playTrack,
    togglePlay,
    seek,
    playNext,
    playPrev,
    createPlaylist,
    updatePlaylist,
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
  const [savedBlendId, setSavedBlendId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`melodra_room_blend_${code}`);
    } catch {
      return null;
    }
  });

  // Pending sync banner for Guest browsers that block autoplay before user gesture
  const [pendingSync, setPendingSync] = useState<{
    track: Track;
    position: number;
    isPlaying: boolean;
  } | null>(null);

  // Quick Add / Replace Song modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);

  // Live refs so realtime callbacks never capture stale playback state
  const isPlayingRef = useRef(isPlaying);
  const currentTrackRef = useRef(currentTrack);
  const currentTimeRef = useRef(currentTime);
  const roomQueueRef = useRef(roomQueue);
  isPlayingRef.current = isPlaying;
  currentTrackRef.current = currentTrack;
  currentTimeRef.current = currentTime;
  roomQueueRef.current = roomQueue;

  const connRef = useRef<RoomConnection | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const suppressSyncRef = useRef(false);

  const isDesktop =
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true;
  const isChatVisible = isDesktop || mobileTab === "chat";
  const { permission, requestPermission, notifyIncoming, toastMsg, dismissToast } =
    useChatNotifications(myId, isChatVisible);
  const notifyIncomingRef = useRef(notifyIncoming);
  notifyIncomingRef.current = notifyIncoming;

  const applyRemotePlayback = (track: Track | null, pos: number, shouldPlay: boolean, updatedAt: number) => {
    if (!track) return;
    const latency = Math.max(0, Math.min(8, (Date.now() - updatedAt) / 1000));
    const targetPos = shouldPlay ? pos + latency : pos;

    const isSameTrack = currentTrackRef.current?.id === track.id;
    suppressSyncRef.current = true;
    if (!isSameTrack) {
      void playTrack(track, [track, ...roomQueueRef.current.map((q) => q.track)])
        .then(() => {
          seek(targetPos);
          if (!shouldPlay && isPlayingRef.current) {
            togglePlay();
          }
        })
        .catch(() => {
          setPendingSync({ track, position: targetPos, isPlaying: shouldPlay });
        });
      // Show one-tap audio unlock banner if browser may block autoplay
      if (shouldPlay && !isHost) {
        setPendingSync({ track, position: targetPos, isPlaying: true });
      }
    } else {
      const drift = Math.abs(currentTimeRef.current - targetPos);
      if (drift > 2) {
        seek(targetPos);
      }
      if (shouldPlay && !isPlayingRef.current) {
        togglePlay();
      } else if (!shouldPlay && isPlayingRef.current) {
        togglePlay();
      }
    }
    window.setTimeout(() => {
      suppressSyncRef.current = false;
    }, 350);
  };

  useEffect(() => {
    saveRecentRoom({ id: code, name: roomName, mode: roomMode, createdAt: Date.now() });
    const me: RoomParticipant = { id: myId, name: myName, avatarColor: myColor, isHost, lastSeen: Date.now() };
    const conn = connectToRoom(
      code,
      me,
      (ev) => {
        if (ev.type === "syncStateRequest") {
          if (ev.senderId === myId) return;
          if (currentTrackRef.current || roomQueueRef.current.length > 0) {
            conn.send({
              type: "syncStateResponse",
              targetId: ev.senderId,
              senderId: myId,
              currentTrack: currentTrackRef.current,
              isPlaying: isPlayingRef.current,
              currentTime: currentTimeRef.current,
              updatedAt: Date.now(),
              queue: roomQueueRef.current,
            });
          }
          return;
        }

        if (ev.type === "syncStateResponse") {
          if (ev.targetId !== myId) return;
          if (ev.queue.length > 0 && roomQueueRef.current.length === 0) {
            setRoomQueue(ev.queue);
          }
          if (ev.currentTrack && !currentTrackRef.current) {
            applyRemotePlayback(ev.currentTrack, ev.currentTime, ev.isPlaying, ev.updatedAt);
          }
          return;
        }

        if (ev.type === "syncHeartbeat") {
          if (ev.senderId === myId || suppressSyncRef.current) return;
          if (ev.currentTrack) {
            applyRemotePlayback(ev.currentTrack, ev.currentTime, ev.isPlaying, ev.updatedAt);
          }
          return;
        }

        if (
          (ev.type === "play" || ev.type === "pause" || ev.type === "seek" || ev.type === "changeTrack") &&
          ev.senderId === myId
        ) {
          return;
        }

        if (ev.type === "play") {
          suppressSyncRef.current = true;
          seek(ev.position + Math.max(0, Math.min(4, (Date.now() - ev.at) / 1000)));
          if (!isPlayingRef.current) togglePlay();
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "pause") {
          suppressSyncRef.current = true;
          if (isPlayingRef.current) togglePlay();
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "seek") {
          suppressSyncRef.current = true;
          seek(ev.position);
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "changeTrack") {
          applyRemotePlayback(ev.track, ev.position, true, ev.at);
        } else if (ev.type === "addQueueItem") {
          setRoomQueue((prev) => (prev.some((q) => q.id === ev.item.id) ? prev : [...prev, ev.item]));
        } else if (ev.type === "updateQueue") {
          setRoomQueue(ev.queue);
        } else if (ev.type === "sendMessage") {
          setMessages((prev) => (prev.some((m) => m.id === ev.message.id) ? prev : [...prev, ev.message]));
          notifyIncomingRef.current(ev.message);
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

    // Ask active peers/Host for latest playback state & queue right after joining
    const reqTimer = window.setTimeout(() => {
      conn.send({ type: "syncStateRequest", senderId: myId });
    }, 350);

    // Periodic drift correction heartbeat (~5s) from active playing peer/Host
    const hb = window.setInterval(() => {
      if ((isHost || isPlayingRef.current) && currentTrackRef.current) {
        conn.send({
          type: "syncHeartbeat",
          senderId: myId,
          currentTrack: currentTrackRef.current,
          isPlaying: isPlayingRef.current,
          currentTime: currentTimeRef.current,
          updatedAt: Date.now(),
        });
      }
    }, 5000);

    return () => {
      window.clearTimeout(reqTimer);
      window.clearInterval(hb);
      conn.disconnect();
      connRef.current = null;
    };
  }, [code, myId, myName, myColor, isHost, roomName, roomMode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleUnlockGuestAudio = () => {
    if (!pendingSync) return;
    suppressSyncRef.current = true;
    void playTrack(pendingSync.track, [pendingSync.track, ...roomQueue.map((q) => q.track)]).then(() => {
      seek(pendingSync.position);
      if (!isPlayingRef.current && pendingSync.isPlaying) {
        togglePlay();
      }
      setPendingSync(null);
      window.setTimeout(() => {
        suppressSyncRef.current = false;
      }, 300);
    });
  };

  const broadcastQueueUpdate = (next: RoomQueueItem[]) => {
    setRoomQueue(next);
    connRef.current?.send({ type: "updateQueue", queue: next, senderId: myId });
  };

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
    setPendingSync(null);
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
    setPendingSync(null);
    void playTrack(tr, [tr, ...roomQueue.map((q) => q.track)]);
    connRef.current?.send({
      type: "changeTrack",
      track: tr,
      position: 0,
      senderId: myId,
      at: Date.now(),
    });
  };

  const handlePickTrackFromModal = (tr: Track) => {
    if (replaceIndex !== null) {
      const next = roomQueue.map((item, idx) =>
        idx === replaceIndex
          ? { ...item, track: tr, addedBy: myName, addedByColor: myColor, addedAt: Date.now() }
          : item
      );
      broadcastQueueUpdate(next);
      setReplaceIndex(null);
      setAddModalOpen(false);
      showToast(isId ? `Lagu diganti menjadi "${tr.title}"` : `Swapped to "${tr.title}"`);
      return;
    }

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

  // Single Blend Playlist Card (create once, overwrite/update on repeat clicks)
  const savedBlendPlaylist = savedBlendId ? playlists.find((p) => p.id === savedBlendId) : undefined;

  const handleSaveBlend = () => {
    const allTracks = [
      ...(currentTrack ? [currentTrack] : []),
      ...roomQueue.map((q) => q.track),
    ].filter((tr, idx, arr) => arr.findIndex((x) => x.id === tr.id) === idx);
    if (allTracks.length === 0) {
      showToast(isId ? "Belum ada lagu di ruang ini" : "No tracks in this room yet");
      return;
    }
    const blendName = `Blend: ${roomName}`;
    const blendDesc = isId
      ? `Playlist kolaborasi dari ruang #${code} (${participants.length} peserta)`
      : `Collaborative blend from room #${code} (${participants.length} listeners)`;

    if (savedBlendPlaylist) {
      updatePlaylist(savedBlendPlaylist.id, {
        name: blendName,
        description: blendDesc,
        tracks: allTracks,
      });
      showToast(isId ? "Kartu Playlist Blend diperbarui" : "Blend playlist updated");
      return;
    }

    const created = createPlaylist(blendName, blendDesc);
    updatePlaylist(created.id, { tracks: allTracks });
    setSavedBlendId(created.id);
    try {
      localStorage.setItem(`melodra_room_blend_${code}`, created.id);
    } catch {
      // ignore
    }
    showToast(isId ? "Disimpan sebagai 1 Playlist Blend" : "Saved as Blend playlist");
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
    <div className="space-y-3">
      {/* One-tap autoplay unlock banner for Guests */}
      <AnimatePresence>
        {pendingSync && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onClick={handleUnlockGuestAudio}
            className="w-full px-4 py-3 rounded-2xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold cursor-pointer shadow-lg"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Volume2 size={16} />
            <span>
              {isId
                ? `Ketuk untuk Mulai Mendengarkan Bareng · ${pendingSync.track.title}`
                : `Tap to Listen Together · ${pendingSync.track.title}`}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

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
    </div>
  );

  const renderQueueSection = () => (
    <div className="space-y-4">
      <CollaborativeQueue
        items={roomQueue}
        isId={isId}
        onPlayItem={handlePlayTrackInRoom}
        onAddSong={() => {
          setReplaceIndex(null);
          setAddModalOpen(true);
        }}
        onSaveBlend={handleSaveBlend}
        onMoveTop={(idx) => {
          if (idx <= 0) return;
          const next = [...roomQueue];
          const [picked] = next.splice(idx, 1);
          next.unshift(picked);
          broadcastQueueUpdate(next);
        }}
        onMoveUp={(idx) => {
          if (idx <= 0) return;
          const next = [...roomQueue];
          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
          broadcastQueueUpdate(next);
        }}
        onMoveDown={(idx) => {
          if (idx >= roomQueue.length - 1) return;
          const next = [...roomQueue];
          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
          broadcastQueueUpdate(next);
        }}
        onReplace={(idx) => {
          setReplaceIndex(idx);
          setAddModalOpen(true);
        }}
        onRemove={(idx) => {
          broadcastQueueUpdate(roomQueue.filter((_, i) => i !== idx));
        }}
      />

      {/* Strictly 1 Blend Playlist Card directly beneath the Collaborative Queue */}
      {savedBlendPlaylist && (
        <BlendPreviewCard
          playlist={savedBlendPlaylist}
          participantCount={participants.length}
          isId={isId}
          onOpen={() => navigate(`/playlist/${savedBlendPlaylist.id}`)}
          onPlayAll={() => {
            if (savedBlendPlaylist.tracks[0]) {
              handlePlayTrackInRoom(savedBlendPlaylist.tracks[0]);
            }
          }}
        />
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
          Live Chat
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
            {participants.length} online
          </span>
          <button
            type="button"
            onClick={() => void requestPermission()}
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
      {/* Floating In-App Chat Notification Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            onClick={() => {
              setMobileTab("chat");
              dismissToast();
            }}
            className="fixed top-4 right-4 z-[80] max-w-xs px-4 py-3 rounded-2xl border shadow-2xl flex items-center gap-3 text-left cursor-pointer melodra-glass"
            style={{
              backgroundColor: "var(--glass-bg, var(--surface))",
              borderColor: "var(--accent)",
              backdropFilter: settings.materialStyle === "liquid" ? "blur(24px) saturate(180%)" : undefined,
              WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(24px) saturate(180%)" : undefined,
            }}
          >
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: toastMsg.senderColor }}
            >
              {toastMsg.senderName.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold truncate" style={{ color: "var(--accent)" }}>
                {toastMsg.senderName}
              </p>
              <p className="text-xs truncate" style={{ color: "var(--text-primary)" }}>
                {toastMsg.text}
              </p>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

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
          {renderQueueSection()}
        </div>
        <div className="lg:col-span-5">{renderChatPanel()}</div>
      </div>

      <div className="lg:hidden space-y-4">
        {mobileTab === "player" && renderPlayerCard()}
        {mobileTab === "queue" && renderQueueSection()}
        {mobileTab === "chat" && renderChatPanel()}
      </div>

      {/* Quick Search Modal to Add or Replace Tracks in Room */}
      <ModalSheet
        open={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          setReplaceIndex(null);
        }}
        title={
          replaceIndex !== null
            ? isId
              ? "Ganti Lagu pada Slot Ini"
              : "Swap Track in Slot"
            : isId
              ? "Tambah Lagu ke Ruang"
              : "Add Song to Room"
        }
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
                onClick={() => handlePickTrackFromModal(tr)}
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
