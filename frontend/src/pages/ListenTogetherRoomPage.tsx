import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  Copy,
  ListPlus,
  Pause,
  Play,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FORMAT_DURATION } from "../data/constants";
import { useChatNotifications } from "../hooks/useChatNotifications";
import { searchTracks } from "../services/api";
import { audioEngine } from "../services/audioEngine";
import { webAudioEnhancer } from "../services/audioEnhancer";
import { prefetchAudioSource, resolveAudioSource } from "../services/audioResolver";
import {
  connectToRoom,
  loadRoomSnapshot,
  RoomChatMessage,
  RoomConnection,
  RoomParticipant,
  RoomQueueItem,
  RoomReaction,
  saveRecentRoom,
  saveRoomSnapshot,
} from "../services/listenTogether";
import { useMelodra } from "../store/useMelodraStore";
import { Track } from "../types/music";
import { ModalSheet } from "../components/common/ModalSheet";
import { BlendPreviewCard } from "../components/room/BlendPreviewCard";
import { CollaborativeQueue } from "../components/room/CollaborativeQueue";
import { LiveChatPanel } from "../components/room/LiveChatPanel";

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
  const [roomQueue, setRoomQueue] = useState<RoomQueueItem[]>(() => {
    try {
      const raw = localStorage.getItem(`melodra_room_queue_${code}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as RoomQueueItem[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<RoomReaction[]>([]);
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

  // Start-Together Ready Handshake status & Host leave/resume banners
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [hostPausedBanner, setHostPausedBanner] = useState<number | null>(null);
  const [resumePrompt, setResumePrompt] = useState<{ track: Track; position: number } | null>(null);

  // Live refs so realtime callbacks never capture stale playback state
  const isPlayingRef = useRef(isPlaying);
  const currentTrackRef = useRef(currentTrack);
  const currentTimeRef = useRef(currentTime);
  const roomQueueRef = useRef(roomQueue);
  const participantsRef = useRef<RoomParticipant[]>(participants);
  const queueUpdatedAtRef = useRef<number>(0);
  const syncSeqRef = useRef<number>(0);
  const startedAtRef = useRef<number | null>(null);
  const positionAtStartRef = useRef<number>(0);
  const lastHandledTrackIdRef = useRef<string>("");
  const hostPresentRef = useRef<boolean>(true);
  const pausedReasonRef = useRef<"host_left" | null>(null);
  const hasBroadcastHostLeaveRef = useRef<boolean>(false);
  const lastSyncUpdatedAtRef = useRef<number>(0);
  const lastHardSeekAtRef = useRef<number>(0);
  const lastTrackChangeAtRef = useRef<number>(0);
  const isChangingTrackRef = useRef<boolean>(false);
  const readySetRef = useRef<{ seq: number; trackId: string; readyIds: Set<string>; timeoutId: number | null }>({
    seq: 0,
    trackId: "",
    readyIds: new Set(),
    timeoutId: null,
  });
  const scrubTimerRef = useRef<number | null>(null);
  const skipBtnLockRef = useRef<number>(0);
  const scheduledStartRef = useRef<number | null>(null);
  isPlayingRef.current = isPlaying;
  currentTrackRef.current = currentTrack;
  currentTimeRef.current = currentTime;
  roomQueueRef.current = roomQueue;
  participantsRef.current = participants;

  // Fast, uniform buffering inside Listen Together so fast Wi-Fi & slower 4G phones stay aligned
  const ROOM_FAST_QUALITY = "standard" as const;

  // Background-preload the next 2 tracks in the Collaborative Queue for instant transitions
  useEffect(() => {
    if (!currentTrack || roomQueue.length === 0) return;
    const idx = roomQueue.findIndex((q) => q.track.id === currentTrack.id);
    const next1 = idx === -1 ? roomQueue[0] : roomQueue[(idx + 1) % roomQueue.length];
    const next2 =
      roomQueue.length > 1
        ? idx === -1
          ? roomQueue[1]
          : roomQueue[(idx + 2) % roomQueue.length]
        : null;

    if (next1?.track && next1.track.id !== currentTrack.id) {
      prefetchAudioSource(next1.track, ROOM_FAST_QUALITY);
      void resolveAudioSource(next1.track, ROOM_FAST_QUALITY, {
        preferMp4: !audioEngine.canPlayWebmOpus(),
      })
        .then((res) => {
          if (res?.mode === "stream" && res.streamUrl) {
            audioEngine.preloadNext(res.streamUrl);
          }
        })
        .catch(() => {
          // Best-effort preload.
        });
    }
    if (next2?.track && next2.track.id !== currentTrack.id && next2.track.id !== next1?.track.id) {
      prefetchAudioSource(next2.track, ROOM_FAST_QUALITY);
    }
  }, [currentTrack?.id, roomQueue]);

  // Reset playbackRate gently on unmount so normal listening stays at 1.0x
  useEffect(() => {
    return () => {
      try {
        audioEngine.element.playbackRate = 1.0;
      } catch {
        // ignore
      }
      if (readySetRef.current.timeoutId) {
        window.clearTimeout(readySetRef.current.timeoutId);
      }
      if (scrubTimerRef.current) {
        window.clearTimeout(scrubTimerRef.current);
      }
    };
  }, []);

  // Persist room queue locally so refreshing doesn't wipe it back to 0
  useEffect(() => {
    try {
      localStorage.setItem(`melodra_room_queue_${code}`, JSON.stringify(roomQueue));
    } catch {
      // Ignore quota errors.
    }
  }, [code, roomQueue]);

  const connRef = useRef<RoomConnection | null>(null);
  const suppressSyncRef = useRef(false);

  const isDesktop =
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true;
  const isChatVisible = isDesktop || mobileTab === "chat";
  const { permission, requestPermission, notifyIncoming, toastMsg, dismissToast } =
    useChatNotifications(myId, isChatVisible);
  const notifyIncomingRef = useRef(notifyIncoming);
  notifyIncomingRef.current = notifyIncoming;

  const mergeQueueItems = (local: RoomQueueItem[], incoming: RoomQueueItem[]): RoomQueueItem[] => {
    const map = new Map<string, RoomQueueItem>();
    local.forEach((it) => map.set(it.id, it));
    incoming.forEach((it) => map.set(it.id, it));
    return Array.from(map.values()).sort((a, b) => a.addedAt - b.addedAt);
  };

  const isActiveLeader = () => {
    if (isHost) return true;
    const list = participantsRef.current;
    if (list.some((p) => p.isHost)) return false;
    const sorted = [...list].sort((a, b) => a.id.localeCompare(b.id));
    return sorted[0]?.id === myId;
  };

  const waitForAudioReady = (timeoutMs = 3500): Promise<boolean> => {
    return new Promise((resolve) => {
      const el = audioEngine.element;
      if (el.readyState >= 2) {
        resolve(true);
        return;
      }
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        el.removeEventListener("canplay", onReady);
        el.removeEventListener("loadeddata", onReady);
        resolve(ok);
      };
      const onReady = () => finish(true);
      const timer = window.setTimeout(() => finish(false), timeoutMs);
      el.addEventListener("canplay", onReady, { once: true });
      el.addEventListener("loadeddata", onReady, { once: true });
    });
  };

  const emitStartPlaybackIfReady = (seq: number, trackId: string) => {
    const state = readySetRef.current;
    if (state.seq !== seq || state.trackId !== trackId) return;
    const needed = Math.max(1, participantsRef.current.length);
    if (state.readyIds.size >= needed) {
      if (state.timeoutId) {
        window.clearTimeout(state.timeoutId);
        state.timeoutId = null;
      }
      const startAt = Date.now() + 600;
      connRef.current?.send({
        type: "startPlayback",
        trackId,
        syncSeq: seq,
        startAt,
        position: 0,
        senderId: myId,
      });
      scheduleExactStart(trackId, seq, 0, startAt);
    } else if (isId) {
      setSyncStatus(`Menunggu peserta lain siap... (${state.readyIds.size}/${needed})`);
    } else {
      setSyncStatus(`Waiting for listeners... (${state.readyIds.size}/${needed})`);
    }
  };

  const computeSavedPosition = (): number => {
    if (isPlayingRef.current && startedAtRef.current) {
      return Math.max(0, positionAtStartRef.current + (Date.now() - startedAtRef.current) / 1000);
    }
    return Math.max(0, currentTimeRef.current || positionAtStartRef.current || 0);
  };

  const persistSnapshot = (override?: Partial<{ isPlaying: boolean; positionAtStart: number; startedAt: number | null; hostPresent: boolean; pausedReason: "host_left" | null }>) => {
    const tr = currentTrackRef.current;
    if (!tr) return;
    saveRoomSnapshot(code, {
      track: tr,
      isPlaying: override?.isPlaying ?? isPlayingRef.current,
      startedAt: override?.startedAt !== undefined ? override.startedAt : startedAtRef.current,
      positionAtStart: override?.positionAtStart ?? positionAtStartRef.current,
      syncSeq: syncSeqRef.current,
      hostPresent: override?.hostPresent ?? hostPresentRef.current,
      pausedReason: override?.pausedReason !== undefined ? override.pausedReason : pausedReasonRef.current,
      updatedAt: Date.now(),
    });
  };

  const emitHostLeavePause = () => {
    if (!isHost || hasBroadcastHostLeaveRef.current) return;
    const tr = currentTrackRef.current;
    if (!tr) return;
    hasBroadcastHostLeaveRef.current = true;
    const savedPos = computeSavedPosition();
    syncSeqRef.current += 1;
    startedAtRef.current = null;
    positionAtStartRef.current = savedPos;
    hostPresentRef.current = false;
    pausedReasonRef.current = "host_left";
    saveRoomSnapshot(code, {
      track: tr,
      isPlaying: false,
      startedAt: null,
      positionAtStart: savedPos,
      syncSeq: syncSeqRef.current,
      hostPresent: false,
      pausedReason: "host_left",
      updatedAt: Date.now(),
    });
    connRef.current?.send({
      type: "hostLeft",
      positionAtStart: savedPos,
      syncSeq: syncSeqRef.current,
      senderId: myId,
      pausedReason: "host_left",
    });
  };

  const scheduleExactStart = (trackId: string, seq: number, position: number, startAt: number) => {
    // Strict monotonic syncSeq guard prevents stale or echo events from resetting playback
    if (seq < syncSeqRef.current) return;
    syncSeqRef.current = seq;
    startedAtRef.current = startAt;
    positionAtStartRef.current = position;
    hostPresentRef.current = true;
    pausedReasonRef.current = null;
    setHostPausedBanner(null);

    if (scheduledStartRef.current) {
      window.clearTimeout(scheduledStartRef.current);
      scheduledStartRef.current = null;
    }
    const delay = Math.max(0, Math.min(2000, startAt - Date.now()));
    const launch = () => {
      scheduledStartRef.current = null;
      if (currentTrackRef.current?.id !== trackId && position === 0) return;
      // Same-track anti-reset guard: never pull Device A back to 00:00 if already playing past 2s
      if (
        position === 0 &&
        lastHandledTrackIdRef.current === trackId &&
        currentTrackRef.current?.id === trackId &&
        isPlayingRef.current &&
        currentTimeRef.current > 2
      ) {
        setSyncStatus(null);
        setPendingSync(null);
        return;
      }
      lastHandledTrackIdRef.current = trackId;
      suppressSyncRef.current = true;
      const elapsed = Math.max(0, (Date.now() - startAt) / 1000);
      const targetPos = position + (delay === 0 ? elapsed : 0);
      seek(targetPos);
      try {
        audioEngine.element.playbackRate = 1.0;
      } catch {
        // ignore
      }
      if (!isPlayingRef.current) {
        togglePlay();
      }
      persistSnapshot({ isPlaying: true, positionAtStart: position, startedAt: startAt, hostPresent: true, pausedReason: null });
      setSyncStatus(null);
      setPendingSync(null);
      setResumePrompt(null);
      window.setTimeout(() => {
        suppressSyncRef.current = false;
      }, 300);
    };
    if (delay > 30) {
      scheduledStartRef.current = window.setTimeout(launch, delay);
    } else {
      launch();
    }
  };

  const prepareTrackForHandshake = (track: Track, seq: number, isInitiator: boolean) => {
    if (seq < syncSeqRef.current) return;
    const now = Date.now();
    if (now - lastTrackChangeAtRef.current < 1800 && seq === syncSeqRef.current) return;
    syncSeqRef.current = seq;
    lastTrackChangeAtRef.current = now;
    isChangingTrackRef.current = true;
    setSyncStatus(isId ? "Menyiapkan lagu bareng..." : "Preparing track together...");
    setPendingSync(null);

    if (isInitiator) {
      if (readySetRef.current.timeoutId) window.clearTimeout(readySetRef.current.timeoutId);
      const timeoutId = window.setTimeout(() => {
        const startAt = Date.now() + 600;
        connRef.current?.send({
          type: "startPlayback",
          trackId: track.id,
          syncSeq: seq,
          startAt,
          position: 0,
          senderId: myId,
        });
        scheduleExactStart(track.id, seq, 0, startAt);
      }, 3500);
      readySetRef.current = { seq, trackId: track.id, readyIds: new Set(), timeoutId };
    }

    suppressSyncRef.current = true;
    void playTrack(track, [track, ...roomQueueRef.current.map((q) => q.track)])
      .then(async () => {
        // Keep paused at 0:00 until START_PLAYBACK fires so no one starts early
        seek(0);
        if (isPlayingRef.current) togglePlay();
        await waitForAudioReady(4000);
        connRef.current?.send({
          type: "participantReady",
          trackId: track.id,
          syncSeq: seq,
          senderId: myId,
        });
        if (isInitiator) {
          readySetRef.current.readyIds.add(myId);
          emitStartPlaybackIfReady(seq, track.id);
        }
      })
      .catch(() => {
        // Never fire next() on local buffer error — offer one-tap retry banner instead
        setPendingSync({ track, position: 0, isPlaying: true });
        setSyncStatus(null);
      })
      .finally(() => {
        window.setTimeout(() => {
          isChangingTrackRef.current = false;
          suppressSyncRef.current = false;
        }, 450);
      });
  };

  const applyRemotePlayback = (
    track: Track | null,
    pos: number,
    shouldPlay: boolean,
    updatedAt: number,
    startAt?: number,
    incomingSeq?: number
  ) => {
    if (!track) return;
    if (updatedAt < lastSyncUpdatedAtRef.current) return;
    if (typeof incomingSeq === "number" && incomingSeq < syncSeqRef.current) return;
    lastSyncUpdatedAtRef.current = updatedAt;

    const now = Date.now();
    const expectedPos = shouldPlay
      ? startAt && startAt <= now
        ? pos + (now - startAt) / 1000
        : pos + Math.max(0, Math.min(8, (now - updatedAt) / 1000))
      : pos;
    const targetPos = Math.max(0, expectedPos);

    const isSameTrack = currentTrackRef.current?.id === track.id;
    if (!isSameTrack) {
      if (isChangingTrackRef.current) return;
      suppressSyncRef.current = true;
      setSyncStatus(isId ? "Menyiapkan audio..." : "Preparing audio...");
      void playTrack(track, [track, ...roomQueueRef.current.map((q) => q.track)])
        .then(async () => {
          await waitForAudioReady(3500);
          seek(targetPos);
          if (!shouldPlay && isPlayingRef.current) togglePlay();
          setSyncStatus(null);
        })
        .catch(() => {
          setPendingSync({ track, position: targetPos, isPlaying: shouldPlay });
          setSyncStatus(null);
        })
        .finally(() => {
          window.setTimeout(() => {
            suppressSyncRef.current = false;
          }, 400);
        });
      if (shouldPlay && !isHost) {
        setPendingSync({ track, position: targetPos, isPlaying: true });
      }
      return;
    }

    // iOS Safari–safe Drift Correction:
    // - Never hard-seek on minor drift; let native <audio> timeupdate tick smoothly (0:10 -> 0:11 -> 0:12)
    // - Hard seek ONLY if severely out of sync (>= 8.0s) with >= 12s cooldown
    const signedDrift = currentTimeRef.current - targetPos;
    const absDrift = Math.abs(signedDrift);
    try {
      audioEngine.element.playbackRate = 1.0;
    } catch {
      // ignore playbackRate errors on unsupported streams
    }

    if (absDrift >= 8.0 && now - lastHardSeekAtRef.current > 12000) {
      lastHardSeekAtRef.current = now;
      suppressSyncRef.current = true;
      seek(targetPos);
      window.setTimeout(() => {
        suppressSyncRef.current = false;
      }, 350);
    }

    if (shouldPlay && !isPlayingRef.current) {
      togglePlay();
    } else if (!shouldPlay && isPlayingRef.current) {
      togglePlay();
    }
  };

  useEffect(() => {
    saveRecentRoom({ id: code, name: roomName, mode: roomMode, createdAt: Date.now() });
    const me: RoomParticipant = { id: myId, name: myName, avatarColor: myColor, isHost, lastSeen: Date.now() };
    const conn = connectToRoom(
      code,
      me,
      (ev) => {
        if (ev.type === "hostLeft") {
          if (ev.syncSeq <= syncSeqRef.current) return;
          syncSeqRef.current = ev.syncSeq;
          startedAtRef.current = null;
          positionAtStartRef.current = ev.positionAtStart;
          hostPresentRef.current = false;
          pausedReasonRef.current = "host_left";
          suppressSyncRef.current = true;
          seek(ev.positionAtStart);
          if (isPlayingRef.current) togglePlay();
          setHostPausedBanner(ev.positionAtStart);
          setSyncStatus(null);
          persistSnapshot({
            isPlaying: false,
            startedAt: null,
            positionAtStart: ev.positionAtStart,
            hostPresent: false,
            pausedReason: "host_left",
          });
          window.setTimeout(() => {
            suppressSyncRef.current = false;
          }, 300);
          return;
        }

        if (ev.type === "hostRejoined") {
          if (ev.syncSeq <= syncSeqRef.current) return;
          syncSeqRef.current = ev.syncSeq;
          setHostPausedBanner(null);
          setResumePrompt(null);
          hostPresentRef.current = true;
          pausedReasonRef.current = null;
          if (currentTrackRef.current?.id !== ev.track.id) {
            void playTrack(ev.track, [ev.track, ...roomQueueRef.current.map((q) => q.track)])
              .then(async () => {
                await waitForAudioReady(3000);
                scheduleExactStart(ev.track.id, ev.syncSeq, ev.positionAtStart, ev.startedAt);
              })
              .catch(() => {
                setPendingSync({ track: ev.track, position: ev.positionAtStart, isPlaying: true });
              });
          } else {
            scheduleExactStart(ev.track.id, ev.syncSeq, ev.positionAtStart, ev.startedAt);
          }
          return;
        }

        if (ev.type === "participantReady") {
          if (ev.syncSeq === readySetRef.current.seq && ev.trackId === readySetRef.current.trackId) {
            readySetRef.current.readyIds.add(ev.senderId);
            emitStartPlaybackIfReady(ev.syncSeq, ev.trackId);
          }
          return;
        }

        if (ev.type === "startPlayback") {
          scheduleExactStart(ev.trackId, ev.syncSeq, ev.position, ev.startAt);
          return;
        }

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
              queueUpdatedAt: queueUpdatedAtRef.current,
              syncSeq: syncSeqRef.current,
            });
          }
          return;
        }

        if (ev.type === "syncStateResponse") {
          if (ev.targetId && ev.targetId !== myId) return;
          if (ev.queue.length > 0) {
            const incomingTs = ev.queueUpdatedAt || 0;
            if (incomingTs > queueUpdatedAtRef.current) {
              queueUpdatedAtRef.current = incomingTs;
              setRoomQueue(ev.queue);
            } else if (roomQueueRef.current.length === 0) {
              setRoomQueue(ev.queue);
            } else {
              setRoomQueue((prev) => mergeQueueItems(prev, ev.queue));
            }
          }
          if (ev.currentTrack && (!currentTrackRef.current || (isPlayingRef.current !== ev.isPlaying))) {
            applyRemotePlayback(ev.currentTrack, ev.currentTime, ev.isPlaying, ev.updatedAt, undefined, ev.syncSeq);
          }
          return;
        }

        if (ev.type === "syncHeartbeat") {
          if (ev.senderId === myId || suppressSyncRef.current || isChangingTrackRef.current) return;
          // Auto-reconcile if queue counts drift apart (e.g. 0 vs 3 songs)
          if (typeof ev.queueCount === "number" && ev.queueCount !== roomQueueRef.current.length) {
            conn.send({ type: "syncStateRequest", senderId: myId });
          }
          if (ev.currentTrack && (ev.senderId !== myId)) {
            applyRemotePlayback(ev.currentTrack, ev.currentTime, ev.isPlaying, ev.updatedAt, undefined, ev.syncSeq);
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
          applyRemotePlayback(currentTrackRef.current, ev.position, true, ev.at, ev.startAt, ev.syncSeq);
        } else if (ev.type === "pause") {
          suppressSyncRef.current = true;
          if (isPlayingRef.current) togglePlay();
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "seek") {
          suppressSyncRef.current = true;
          lastHardSeekAtRef.current = Date.now();
          seek(ev.position);
          window.setTimeout(() => { suppressSyncRef.current = false; }, 250);
        } else if (ev.type === "changeTrack") {
          const seq = ev.syncSeq || syncSeqRef.current + 1;
          prepareTrackForHandshake(ev.track, seq, false);
        } else if (ev.type === "addQueueItem") {
          queueUpdatedAtRef.current = Math.max(queueUpdatedAtRef.current, Date.now());
          setRoomQueue((prev) => mergeQueueItems(prev, [ev.item]));
        } else if (ev.type === "updateQueue") {
          const ts = ev.updatedAt || Date.now();
          if (ts >= queueUpdatedAtRef.current) {
            queueUpdatedAtRef.current = ts;
            setRoomQueue(ev.queue);
          }
        } else if (ev.type === "sendMessage") {
          setMessages((prev) => (prev.some((m) => m.id === ev.message.id) ? prev : [...prev, ev.message]));
          notifyIncomingRef.current(ev.message);
        } else if (ev.type === "editMessage") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === ev.messageId && m.senderId === ev.senderId
                ? { ...m, text: ev.text, edited: true }
                : m
            )
          );
        } else if (ev.type === "sendReaction") {
          setFloatingReactions((prev) => [...prev.slice(-10), ev.reaction]);
          window.setTimeout(() => {
            setFloatingReactions((prev) => prev.filter((r) => r.id !== ev.reaction.id));
          }, 2600);
        }
      },
      (list) => setParticipants(list),
      () => {
        // Request latest state the instant Supabase finishes subscribing
        conn.send({ type: "syncStateRequest", senderId: myId });
      }
    );

    connRef.current = conn;
    setTransport(conn.transport);

    // Retry sync state requests to guarantee slow mobile networks receive the exact queue
    const r1 = window.setTimeout(() => conn.send({ type: "syncStateRequest", senderId: myId }), 900);
    const r2 = window.setTimeout(() => conn.send({ type: "syncStateRequest", senderId: myId }), 2500);

    // Periodic drift correction + queue count heartbeat (~3s)
    const hb = window.setInterval(() => {
      if (currentTrackRef.current || roomQueueRef.current.length > 0) {
        conn.send({
          type: "syncHeartbeat",
          senderId: myId,
          currentTrack: currentTrackRef.current,
          isPlaying: isPlayingRef.current,
          currentTime: currentTimeRef.current,
          updatedAt: Date.now(),
          queueCount: roomQueueRef.current.length,
        });
      }
    }, 3000);

    // Auto-resume when Host rejoins a room paused at saved position (never resets to 00:00)
    const snap = loadRoomSnapshot(code);
    if (isHost && snap && snap.track && snap.positionAtStart > 0 && snap.pausedReason === "host_left") {
      syncSeqRef.current = Math.max(syncSeqRef.current, snap.syncSeq);
      positionAtStartRef.current = snap.positionAtStart;
      lastHandledTrackIdRef.current = snap.track.id;
      setResumePrompt({ track: snap.track, position: snap.positionAtStart });
      void playTrack(snap.track, [snap.track, ...roomQueueRef.current.map((q) => q.track)])
        .then(async () => {
          seek(snap.positionAtStart);
          await waitForAudioReady(3000);
          const nextSeq = syncSeqRef.current + 1;
          const startAt = Date.now() + 400;
          syncSeqRef.current = nextSeq;
          conn.send({
            type: "hostRejoined",
            track: snap.track,
            positionAtStart: snap.positionAtStart,
            startedAt: startAt,
            syncSeq: nextSeq,
            senderId: myId,
          });
          scheduleExactStart(snap.track.id, nextSeq, snap.positionAtStart, startAt);
        })
        .catch(() => {
          // Keep one-tap "Lanjutkan dari MM:SS" prompt visible
        });
    }

    const onBeforeUnload = () => emitHostLeavePause();
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      emitHostLeavePause();
      window.clearTimeout(r1);
      window.clearTimeout(r2);
      window.clearInterval(hb);
      if (scheduledStartRef.current) {
        window.clearTimeout(scheduledStartRef.current);
        scheduledStartRef.current = null;
      }
      conn.disconnect();
      connRef.current = null;
    };
  }, [code, myId, myName, myColor, isHost, roomName, roomMode]);

  const unlockMobileAudio = () => {
    try {
      webAudioEnhancer.resume();
      audioEngine.element.muted = false;
      audioEngine.element.volume = 1;
    } catch {
      // ignore
    }
  };

  const handleUnlockGuestAudio = () => {
    unlockMobileAudio();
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
    const ts = Date.now();
    queueUpdatedAtRef.current = ts;
    setRoomQueue(next);
    connRef.current?.send({ type: "updateQueue", queue: next, senderId: myId, updatedAt: ts });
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
    unlockMobileAudio();
    if (roomMode === "host" && !isHost) {
      showToast(isId ? "Hanya host yang mengontrol pemutaran" : "Only the host controls playback");
      return;
    }
    const nextPlaying = !isPlaying;
    const now = Date.now();
    const startAt = nextPlaying ? now + 800 : undefined;
    setPendingSync(null);
    if (nextPlaying) {
      connRef.current?.send({
        type: "play",
        position: currentTime,
        senderId: myId,
        at: now,
        startAt,
      });
      if (scheduledStartRef.current) window.clearTimeout(scheduledStartRef.current);
      scheduledStartRef.current = window.setTimeout(() => {
        if (!isPlayingRef.current) togglePlay();
        scheduledStartRef.current = null;
      }, 800);
    } else {
      togglePlay();
      if (!suppressSyncRef.current) {
        connRef.current?.send({
          type: "pause",
          position: currentTime,
          senderId: myId,
          at: now,
        });
      }
    }
  };

  const handleSeekSync = (pos: number) => {
    seek(pos);
    // Debounce ~400ms so rapid scrubbing only sends the final timestamp
    if (scrubTimerRef.current) window.clearTimeout(scrubTimerRef.current);
    scrubTimerRef.current = window.setTimeout(() => {
      lastHardSeekAtRef.current = Date.now();
      connRef.current?.send({
        type: "seek",
        position: pos,
        senderId: myId,
        at: Date.now(),
        syncSeq: syncSeqRef.current,
      });
      scrubTimerRef.current = null;
    }, 400);
  };

  const handlePlayTrackInRoom = (tr: Track) => {
    unlockMobileAudio();
    const now = Date.now();
    // 2s track transition lock prevents multi-skip echo loops
    if (now - lastTrackChangeAtRef.current < 1800) return;
    const nextSeq = syncSeqRef.current + 1;
    const queueIndex = roomQueueRef.current.findIndex((q) => q.track.id === tr.id);
    connRef.current?.send({
      type: "changeTrack",
      track: tr,
      queueIndex: queueIndex >= 0 ? queueIndex : undefined,
      position: 0,
      senderId: myId,
      at: now,
      syncSeq: nextSeq,
    });
    prepareTrackForHandshake(tr, nextSeq, true);
  };

  const handleSkipRoom = (dir: "prev" | "next") => {
    const now = Date.now();
    if (now - skipBtnLockRef.current < 450) return;
    skipBtnLockRef.current = now;
    if (roomQueue.length === 0) {
      if (dir === "prev") playPrev();
      else playNext();
      return;
    }
    const idx = roomQueue.findIndex((q) => q.track.id === currentTrack?.id);
    const nextIdx =
      dir === "next"
        ? idx === -1
          ? 0
          : (idx + 1) % roomQueue.length
        : idx <= 0
          ? roomQueue.length - 1
          : idx - 1;
    handlePlayTrackInRoom(roomQueue[nextIdx].track);
  };

  // Single-leader auto-next on track end (Guests never emit auto-next)
  useEffect(() => {
    const el = audioEngine.element;
    const onEndedLeader = () => {
      if (!isActiveLeader() || roomQueueRef.current.length === 0) return;
      if (Date.now() - lastTrackChangeAtRef.current < 2200) return;
      const q = roomQueueRef.current;
      const idx = q.findIndex((item) => item.track.id === currentTrackRef.current?.id);
      const nextIdx = idx === -1 ? 0 : (idx + 1) % q.length;
      if (q[nextIdx]) {
        handlePlayTrackInRoom(q[nextIdx].track);
      }
    };
    el.addEventListener("ended", onEndedLeader);
    return () => el.removeEventListener("ended", onEndedLeader);
  }, []);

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

  const handleSendMessage = (text: string, replyTo?: RoomChatMessage["replyTo"]) => {
    const msg: RoomChatMessage = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      senderId: myId,
      senderName: myName,
      senderColor: myColor,
      text,
      sentAt: Date.now(),
      replyTo,
      trackRef: currentTrack ? { title: currentTrack.title, artist: currentTrack.artist } : undefined,
    };
    setMessages((prev) => [...prev, msg]);
    connRef.current?.send({ type: "sendMessage", message: msg });
  };

  const handleEditMessage = (messageId: string, newText: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.senderId === myId ? { ...m, text: newText, edited: true } : m
      )
    );
    connRef.current?.send({
      type: "editMessage",
      messageId,
      text: newText,
      senderId: myId,
      editedAt: Date.now(),
    });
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
      {/* Host Left Auto-Pause Banner (shown to Guests) */}
      <AnimatePresence>
        {hostPausedBanner !== null && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="w-full px-4 py-2.5 rounded-2xl border text-center text-xs font-semibold"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--accent)",
              color: "var(--text-primary)",
            }}
          >
            {isId
              ? `Host keluar dari ruang — musik dijeda di ${FORMAT_DURATION(hostPausedBanner)}`
              : `Host left the room — playback paused at ${FORMAT_DURATION(hostPausedBanner)}`}
          </motion.div>
        )}
      </AnimatePresence>

      {/* One-tap Resume button for Host if autoplay blocked after rejoining */}
      <AnimatePresence>
        {resumePrompt && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onClick={() => {
              const nextSeq = syncSeqRef.current + 1;
              const startAt = Date.now() + 400;
              connRef.current?.send({
                type: "hostRejoined",
                track: resumePrompt.track,
                positionAtStart: resumePrompt.position,
                startedAt: startAt,
                syncSeq: nextSeq,
                senderId: myId,
              });
              scheduleExactStart(resumePrompt.track.id, nextSeq, resumePrompt.position, startAt);
              setResumePrompt(null);
            }}
            className="w-full px-4 py-3 rounded-2xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold cursor-pointer shadow-lg"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Play size={15} fill="currentColor" />
            <span>
              {isId
                ? `Lanjutkan dari ${FORMAT_DURATION(resumePrompt.position)}`
                : `Resume from ${FORMAT_DURATION(resumePrompt.position)}`}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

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
            {syncStatus && (
              <p className="text-[11px] font-semibold animate-pulse" style={{ color: "var(--accent)" }}>
                {syncStatus}
              </p>
            )}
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
              onClick={() => handleSkipRoom("prev")}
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
              onClick={() => handleSkipRoom("next")}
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
    <LiveChatPanel
      messages={messages}
      myId={myId}
      participantCount={participants.length}
      permission={permission}
      isId={isId}
      onRequestNotificationPermission={() => void requestPermission()}
      onSendMessage={handleSendMessage}
      onEditMessage={handleEditMessage}
    />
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
            onClick={() => {
              emitHostLeavePause();
              navigate("/listen-together");
            }}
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

      {/* Mobile tabs stay mounted via CSS visibility for zero-lag switching & zero audio stutter */}
      <div className="lg:hidden space-y-4">
        <div className={mobileTab === "player" ? "block" : "hidden"}>{renderPlayerCard()}</div>
        <div className={mobileTab === "queue" ? "block" : "hidden"}>{renderQueueSection()}</div>
        <div className={mobileTab === "chat" ? "block" : "hidden"}>{renderChatPanel()}</div>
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
