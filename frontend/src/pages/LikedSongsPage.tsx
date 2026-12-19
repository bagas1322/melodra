import React from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Heart, Play, Shuffle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMelodra } from "../store/useMelodraStore";
import { EmptyState } from "../components/common/StateViews";
import { TrackRow } from "../components/common/TrackRow";

export const LikedSongsPage: React.FC = () => {
  const navigate = useNavigate();
  const { likes, playTrack, settings } = useMelodra();
  const isId = settings.language === "id";

  const handlePlayAll = () => {
    if (!likes.length) return;
    void playTrack(likes[0], likes);
    navigate("/now-playing");
  };

  const handleShuffle = () => {
    if (!likes.length) return;
    const shuffled = [...likes].sort(() => Math.random() - 0.5);
    void playTrack(shuffled[0], shuffled);
    navigate("/now-playing");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6"
    >
      <button
        type="button"
        onClick={() => navigate(-1)}
        aria-label="Kembali"
        className="w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
      >
        <ChevronLeft size={20} />
      </button>

      <header className="flex flex-col sm:flex-row sm:items-end gap-5">
        <div
          className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl flex items-center justify-center shrink-0 mx-auto sm:mx-0"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          <Heart size={56} strokeWidth={1.8} fill="currentColor" />
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
            {isId ? "Koleksi" : "Collection"}
          </p>
          <h1 className="font-display text-3xl font-bold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Lagu Disukai" : "Liked Songs"}
          </h1>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {likes.length} {isId ? "lagu tersimpan" : "saved tracks"}
          </p>
          {likes.length > 0 && (
            <div className="flex items-center justify-center sm:justify-start gap-2.5 pt-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handlePlayAll}
                className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-full text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
              >
                <Play size={16} fill="currentColor" />
                <span>{isId ? "Putar Semua" : "Play All"}</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleShuffle}
                className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full border text-sm font-medium cursor-pointer"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
              >
                <Shuffle size={15} />
                <span>Shuffle</span>
              </motion.button>
            </div>
          )}
        </div>
      </header>

      {likes.length === 0 ? (
        <EmptyState
          title={isId ? "Belum ada lagu disukai" : "No liked songs yet"}
          description={
            isId
              ? "Ketuk ikon hati pada lagu mana pun untuk menyimpannya di sini."
              : "Tap the heart icon on any track to save it here."
          }
          actionLabel={isId ? "Cari lagu" : "Find music"}
          onAction={() => navigate("/search")}
        />
      ) : (
        <section className="space-y-1 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
          {likes.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueContext={likes}
              onOpenNowPlaying={() => navigate("/now-playing")}
            />
          ))}
        </section>
      )}
    </motion.div>
  );
};
