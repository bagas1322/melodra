import { supabase } from "./supabaseClient";
import { Track } from "../types/music";

export type RoomMode = "host" | "collab";

export interface RoomParticipant {
  id: string;
  name: string;
  avatarColor: string;
  isHost?: boolean;
  lastSeen: number;
}

export interface RoomQueueItem {
  id: string;
  track: Track;
  addedBy: string;
  addedByColor: string;
  addedAt: number;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  sentAt: number;
  edited?: boolean;
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  trackRef?: { title: string; artist: string };
}

export interface RoomReaction {
  id: string;
  emoji: string;
  senderName: string;
  createdAt: number;
}

export interface RoomRecentMeta {
  id: string;
  name: string;
  mode: RoomMode;
  createdAt: number;
}

export interface RoomPlaybackSnapshot {
  track: Track;
  isPlaying: boolean;
  startedAt: number | null;
  positionAtStart: number;
  syncSeq: number;
  hostPresent: boolean;
  pausedReason: "host_left" | null;
  updatedAt: number;
}

const SNAPSHOT_PREFIX = "melodra_room_snapshot_";

export function saveRoomSnapshot(roomId: string, snapshot: RoomPlaybackSnapshot): void {
  try {
    localStorage.setItem(SNAPSHOT_PREFIX + roomId.toUpperCase(), JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors.
  }
}

export function loadRoomSnapshot(roomId: string): RoomPlaybackSnapshot | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_PREFIX + roomId.toUpperCase());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomPlaybackSnapshot;
    return parsed?.track?.id ? parsed : null;
  } catch {
    return null;
  }
}

export type RoomEvent =
  | { type: "play"; position: number; senderId: string; at: number; startAt?: number; syncSeq?: number }
  | { type: "pause"; position: number; senderId: string; at: number; syncSeq?: number }
  | { type: "seek"; position: number; senderId: string; at: number; syncSeq?: number }
  | {
      type: "changeTrack";
      track: Track;
      queueIndex?: number;
      position: number;
      senderId: string;
      at: number;
      startAt?: number;
      syncSeq?: number;
    }
  | { type: "participantReady"; trackId: string; syncSeq: number; senderId: string }
  | {
      type: "startPlayback";
      trackId: string;
      syncSeq: number;
      startAt: number;
      position: number;
      senderId: string;
    }
  | {
      type: "hostLeft";
      positionAtStart: number;
      syncSeq: number;
      senderId: string;
      pausedReason: "host_left";
    }
  | {
      type: "hostRejoined";
      track: Track;
      positionAtStart: number;
      startedAt: number;
      syncSeq: number;
      senderId: string;
    }
  | { type: "addQueueItem"; item: RoomQueueItem; senderId: string }
  | { type: "updateQueue"; queue: RoomQueueItem[]; senderId: string; updatedAt?: number }
  | { type: "syncStateRequest"; senderId: string }
  | {
      type: "syncStateResponse";
      targetId?: string;
      senderId: string;
      currentTrack: Track | null;
      isPlaying: boolean;
      currentTime: number;
      startedAt?: number | null;
      positionAtStart?: number;
      hostPresent?: boolean;
      pausedReason?: "host_left" | null;
      updatedAt: number;
      queue: RoomQueueItem[];
      queueUpdatedAt?: number;
      syncSeq?: number;
    }
  | {
      type: "syncHeartbeat";
      senderId: string;
      currentTrack: Track | null;
      isPlaying: boolean;
      currentTime: number;
      startedAt?: number | null;
      positionAtStart?: number;
      hostPresent?: boolean;
      pausedReason?: "host_left" | null;
      updatedAt: number;
      queueCount?: number;
      syncSeq?: number;
    }
  | { type: "sendMessage"; message: RoomChatMessage }
  | { type: "editMessage"; messageId: string; text: string; senderId: string; editedAt: number }
  | { type: "sendReaction"; reaction: RoomReaction }
  | { type: "presencePing"; participant: RoomParticipant };

const RECENT_ROOMS_KEY = "melodra_recent_rooms_v1";

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getRecentRooms(): RoomRecentMeta[] {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RoomRecentMeta[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveRecentRoom(meta: RoomRecentMeta): void {
  try {
    const existing = getRecentRooms().filter((r) => r.id !== meta.id);
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify([meta, ...existing].slice(0, 6)));
  } catch {
    // Ignore storage errors.
  }
}

export interface RoomConnection {
  transport: "supabase" | "broadcast";
  send: (event: RoomEvent) => void;
  disconnect: () => void;
}

/**
 * Menghubungkan ruang Listen Together menggunakan Supabase Realtime Broadcast
 * (jika VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY tersedia), dengan fallback
 * otomatis ke BroadcastChannel agar bisa diuji coba langsung antar-tab browser.
 */
export function connectToRoom(
  roomId: string,
  participant: RoomParticipant,
  onEvent: (event: RoomEvent) => void,
  onPresenceChange: (participants: RoomParticipant[]) => void,
  onSubscribed?: () => void
): RoomConnection {
  const channelName = `melodra-room:${roomId.toUpperCase()}`;
  const peers = new Map<string, RoomParticipant>();
  peers.set(participant.id, participant);

  const emitPresence = () => {
    const now = Date.now();
    for (const [id, peer] of peers.entries()) {
      if (id !== participant.id && now - peer.lastSeen > 18000) {
        peers.delete(id);
      }
    }
    onPresenceChange(Array.from(peers.values()));
  };

  const handleIncoming = (event: RoomEvent) => {
    if (event.type === "presencePing") {
      peers.set(event.participant.id, { ...event.participant, lastSeen: Date.now() });
      emitPresence();
      return;
    }
    onEvent(event);
  };

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    bc = new BroadcastChannel(channelName);
    bc.onmessage = (ev) => {
      if (ev.data) handleIncoming(ev.data as RoomEvent);
    };
  }

  let sbChannel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
  const useSupabase = Boolean(supabase);

  if (supabase) {
    sbChannel = supabase.channel(channelName, {
      config: { broadcast: { self: false }, presence: { key: participant.id } },
    });
    sbChannel
      .on("broadcast", { event: "room_event" }, ({ payload }) => {
        if (payload) handleIncoming(payload as RoomEvent);
      })
      .on("presence", { event: "sync" }, () => {
        const state = sbChannel?.presenceState<RoomParticipant>() || {};
        Object.values(state).forEach((list) => {
          list.forEach((p) => peers.set(p.id, { ...p, lastSeen: Date.now() }));
        });
        emitPresence();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void sbChannel?.track({ ...participant, lastSeen: Date.now() });
          onSubscribed?.();
        }
      });
  }

  const send = (event: RoomEvent) => {
    if (bc) {
      try {
        bc.postMessage(event);
      } catch {
        // Ignore closed channel.
      }
    }
    if (sbChannel) {
      void sbChannel.send({ type: "broadcast", event: "room_event", payload: event });
    }
  };

  // Initial presence ping & periodic heartbeat for BroadcastChannel tabs
  send({ type: "presencePing", participant: { ...participant, lastSeen: Date.now() } });
  if (!useSupabase) {
    window.setTimeout(() => onSubscribed?.(), 60);
  }
  const heartbeat = window.setInterval(() => {
    send({ type: "presencePing", participant: { ...participant, lastSeen: Date.now() } });
    emitPresence();
  }, 6000);

  emitPresence();

  return {
    transport: useSupabase ? "supabase" : "broadcast",
    send,
    disconnect: () => {
      window.clearInterval(heartbeat);
      if (bc) {
        bc.close();
        bc = null;
      }
      if (sbChannel && supabase) {
        void supabase.removeChannel(sbChannel);
        sbChannel = null;
      }
    },
  };
}
