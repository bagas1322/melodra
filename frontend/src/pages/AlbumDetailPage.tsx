import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Heart, Play, Shuffle } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { AlbumDetail, fetchAlbumDetail } from "../services/api";
import { useMelodra } from "../store/useMelodraStore";
import { ErrorState, LoadingState } from "../components/common/StateViews";
import { TrackRow } from "../components/common/TrackRow";

export const AlbumDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { playTrack, isAlbumSaved, toggleSaveAlbum, settings } = useMelodra();
  const isId = settings.language === "id";

  const [detail, setDetail] = useState<AlbumDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    fetchAlbumDetail(id)
      .then(setDetail)
      .catch(() =>
        setError(isId ? "Detail album belum bisa dimuat." : "Could not load album details.")
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  const handlePlayAll = () => {
    if (!detail?.tracks.length) return;
    void playTrack(detail.tracks[0], detail.tracks);
    navigate("/now-playing");
  };

  const handleShuffle = () => {
    if (!detail?.tracks.length) return;
    const shuffled = [...detail.tracks].sort(() => Math.random() - 0.5);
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

      {loading ? (
        <LoadingState label={isId ? "Memuat album..." : "Loading album..."} />
      ) : error || !detail ? (
        <ErrorState message={error || "Album tidak ditemukan."} onRetry={load} />
      ) : (
        <>
          <header className="flex flex-col sm:flex-row sm:items-end gap-5">
            <img
              src={detail.cover}
              alt={detail.title}
              className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl object-cover border shrink-0 mx-auto sm:mx-0"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            />
            <div className="min-w-0 flex-1 text-center sm:text-left space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
                Album
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight" style={{ color: "var(--text-primary)" }}>
                {detail.title}
              </h1>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                {detail.artist}
                {detail.releaseDate ? ` · ${detail.releaseDate.slice(0, 4)}` : ""}
                {` · ${detail.trackCount} ${isId ? "lagu" : "tracks"}`}
              </p>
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
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() =>
                    toggleSaveAlbum({
                      id: detail.id,
                      album: detail.title,
                      artist: detail.artist,
                      cover: detail.cover,
                    })
                  }
                  aria-label={
                    isAlbumSaved(detail.id)
                      ? isId
                        ? "Hapus album dari Pustaka"
                        : "Remove album from Library"
                      : isId
                        ? "Simpan album ke Pustaka"
                        : "Save album to Library"
                  }
                  className="w-[42px] h-[42px] rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                  style={{
                    borderColor: isAlbumSaved(detail.id) ? "var(--accent)" : "var(--border)",
                    backgroundColor: "var(--surface)",
                    color: isAlbumSaved(detail.id) ? "var(--accent)" : "var(--text-primary)",
                  }}
                >
                  <Heart size={18} fill={isAlbumSaved(detail.id) ? "currentColor" : "none"} />
                </motion.button>
              </div>
            </div>
          </header>

          <section className="space-y-1 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
            {detail.tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={detail.tracks}
                onOpenNowPlaying={() => navigate("/now-playing")}
              />
            ))}
          </section>
        </>
      )}
    </motion.div>
  );
};
