import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Settings } from "lucide-react";
import { useMelodra } from "../store/useMelodraStore";

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, history, settings } = useMelodra();
  const isId = settings.language === "id";

  const stats = useMemo(() => {
    const now = new Date();
    const monthly = history.filter((h) => {
      const d = new Date(h.playedAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const totalMinutes = Math.round(monthly.reduce((sum, h) => sum + (h.secondsListened || 0), 0) / 60);
    const artistCounts = new Map<string, number>();
    monthly.forEach((h) => {
      artistCounts.set(h.track.artist, (artistCounts.get(h.track.artist) || 0) + 1);
    });
    const topArtist = Array.from(artistCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";
    return {
      totalPlays: monthly.length,
      totalMinutes,
      topArtist,
    };
  }, [history]);

  const initials = (profile.name || "M")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 space-y-6"
    >
      {/* Do not put overflow-hidden on this card so the overlapping avatar stays crisp and unclipped. */}
      <section
        className="rounded-2xl border"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div
          className="relative h-28 sm:h-32 w-full rounded-t-2xl overflow-hidden"
          style={{ backgroundColor: profile.bannerColor || "var(--accent)" }}
        >
          {profile.bannerDataUrl && (
            <img src={profile.bannerDataUrl} alt="Banner profil" className="w-full h-full object-cover" />
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => navigate("/settings")}
            aria-label={isId ? "Buka Pengaturan" : "Open Settings"}
            className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <Settings size={18} strokeWidth={1.75} />
          </motion.button>
        </div>

        <div className="px-5 pb-6 flex flex-col items-center text-center">
          <div
            className="relative z-10 -mt-12 w-24 h-24 rounded-full overflow-hidden flex items-center justify-center text-2xl font-bold border-4 shrink-0"
            style={{
              backgroundColor: profile.avatarColor,
              borderColor: "var(--surface)",
              color: "#F8F6F2",
            }}
          >
            {profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt={profile.name} className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-3" style={{ color: "var(--text-primary)" }}>
            {profile.name}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
            @{profile.username}
          </p>
          {profile.bio && (
            <p className="text-sm mt-2 max-w-md" style={{ color: "var(--text-primary)" }}>
              {profile.bio}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 w-full">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => navigate("/settings/profile")}
              className="px-5 min-h-[42px] rounded-full border text-sm font-medium cursor-pointer"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--bg)",
                color: "var(--text-primary)",
              }}
            >
              {isId ? "Edit Profil" : "Edit Profile"}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => navigate("/wrapped")}
              className="px-5 min-h-[42px] rounded-full text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isId ? "Buka Wrapped Studio" : "Open Wrapped Studio"}
            </motion.button>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Statistik Bulan Ini" : "This Month"}
        </h2>
        <div
          className="grid grid-cols-3 rounded-2xl border divide-x overflow-hidden"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div className="p-3.5 sm:p-5 text-center min-w-0" style={{ borderColor: "var(--border)" }}>
            <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: "var(--text-primary)" }}>
              {stats.totalPlays}
            </p>
            <p className="text-[11px] sm:text-xs mt-1 truncate" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Total Lagu" : "Tracks"}
            </p>
          </div>
          <div className="p-3.5 sm:p-5 text-center min-w-0" style={{ borderColor: "var(--border)" }}>
            <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: "var(--text-primary)" }}>
              {stats.totalMinutes}
            </p>
            <p className="text-[11px] sm:text-xs mt-1 truncate" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Menit Dengar" : "Minutes"}
            </p>
          </div>
          <div className="p-3.5 sm:p-5 text-center min-w-0" style={{ borderColor: "var(--border)" }}>
            <p className="font-display text-lg sm:text-2xl font-bold truncate leading-8 sm:leading-9" style={{ color: "var(--text-primary)" }}>
              {stats.topArtist}
            </p>
            <p className="text-[11px] sm:text-xs mt-1 truncate" style={{ color: "var(--text-secondary)" }}>
              Top Artist
            </p>
          </div>
        </div>
      </section>
    </motion.div>
  );
};
