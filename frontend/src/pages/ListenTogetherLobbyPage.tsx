import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Plus, Radio, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  generateRoomCode,
  getRecentRooms,
  RoomMode,
  saveRecentRoom,
} from "../services/listenTogether";
import { useMelodra } from "../store/useMelodraStore";
import { ProfileAvatarMenu } from "../components/layout/ProfileAvatarMenu";

export const ListenTogetherLobbyPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings } = useMelodra();
  const isId = settings.language === "id";

  const [roomName, setRoomName] = useState("");
  const [roomMode, setRoomMode] = useState<RoomMode>("collab");
  const [joinCode, setJoinCode] = useState("");
  const recentRooms = getRecentRooms();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const id = generateRoomCode();
    const cleanName = roomName.trim() || (isId ? "Ruang Santai Melodra" : "Melodra Chill Room");
    saveRecentRoom({ id, name: cleanName, mode: roomMode, createdAt: Date.now() });
    navigate(`/room/${id}?host=1&name=${encodeURIComponent(cleanName)}&mode=${roomMode}`);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinCode.trim();
    if (!raw) return;
    const match = raw.match(/\/room\/([A-Za-z0-9_-]+)/);
    const code = (match ? match[1] : raw).toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 12);
    if (!code) return;
    navigate(`/room/${code}`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
            <Radio size={14} />
            <span>Listen Together</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            {isId ? "Dengar Bareng & Blend" : "Listen Together & Blend"}
          </h1>
          <p className="text-sm max-w-xl" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Buat ruang dengar sinkron, obrolan langsung, reaksi emoji, dan susun antrean lagu kolaborasi bersama teman."
              : "Create a synced listening room with live chat, emoji reactions, and a collaborative queue."}
          </p>
        </div>
        <ProfileAvatarMenu />
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Create New Room */}
        <form
          onSubmit={handleCreate}
          className="p-5 sm:p-6 rounded-3xl border space-y-4 melodra-glass"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              <Plus size={18} />
            </span>
            <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              {isId ? "Buat Ruang Baru" : "Create a Room"}
            </h2>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Nama ruang" : "Room name"}
            </span>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder={isId ? "Contoh: Putar Malam Bareng" : "Example: Late Night Session"}
              className="w-full px-3.5 min-h-[46px] rounded-xl border text-sm focus:border-[var(--accent)] focus:outline-none"
              style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Mode kontrol" : "Control mode"}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "collab", label: isId ? "Kolaborasi" : "Collaborative" },
                  { id: "host", label: isId ? "Host Kontrol" : "Host Only" },
                ] as { id: RoomMode; label: string }[]
              ).map((m) => {
                const active = roomMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRoomMode(m.id)}
                    className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      borderColor: active ? "var(--accent)" : "var(--border)",
                      backgroundColor: active ? "var(--surface-raised)" : "var(--bg)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <span>{isId ? "Mulai Ruang Live" : "Start Live Room"}</span>
            <ArrowRight size={16} />
          </button>
        </form>

        {/* Join by Code / Link */}
        <form
          onSubmit={handleJoin}
          className="p-5 sm:p-6 rounded-3xl border space-y-4 flex flex-col justify-between melodra-glass"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
              >
                <Users size={17} />
              </span>
              <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {isId ? "Gabung dengan Kode" : "Join with Code"}
              </h2>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                {isId ? "Kode ruang (6 karakter) atau tautan" : "Room code (6 chars) or link"}
              </span>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="ABC123"
                className="w-full px-3.5 min-h-[46px] rounded-xl border text-sm font-mono uppercase tracking-wider focus:border-[var(--accent)] focus:outline-none"
                style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={!joinCode.trim()}
            className="w-full min-h-[48px] rounded-xl border text-sm font-semibold cursor-pointer disabled:opacity-50"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--bg)",
              color: "var(--text-primary)",
            }}
          >
            {isId ? "Gabung Ruang" : "Join Room"}
          </button>
        </form>
      </div>

      {/* Recent & Demo Rooms */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Ruang Terakhir & Demo Lokal" : "Recent & Local Demo Rooms"}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {[
            ...(recentRooms.length > 0 ? recentRooms : []),
            { id: "MELO26", name: isId ? "Demo Santai Malam" : "Demo Night Chill", mode: "collab" as RoomMode, createdAt: 0 },
          ]
            .filter((r, i, arr) => arr.findIndex((x) => x.id === r.id) === i)
            .slice(0, 4)
            .map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => navigate(`/room/${room.id}?name=${encodeURIComponent(room.name)}&mode=${room.mode}`)}
                className="p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                    {room.name}
                  </p>
                  <p className="text-[11px] font-mono" style={{ color: "var(--text-secondary)" }}>
                    #{room.id} · {room.mode === "collab" ? (isId ? "Kolaborasi" : "Collab") : "Host"}
                  </p>
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0"
                  style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                >
                  LIVE
                </span>
              </button>
            ))}
        </div>
      </section>
    </motion.div>
  );
};
