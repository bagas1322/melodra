import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Heart, Play } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { ArtistDetail, fetchArtistDetail } from "../services/api";
import { useMelodra } from "../store/useMelodraStore";
import { ErrorState, LoadingState } from "../components/common/StateViews";
import { TrackRow } from "../components/common/TrackRow";

export const ArtistDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { playTrack, isArtistSaved, toggleSaveArtist, settings } = useMelodra();
  const isId = settings.language === "id";

  const [detail, setDetail] = useState<ArtistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    fetchArtistDetail(id)
      .then(setDetail)
      .catch(() =>
        setError(isId ? "Profil artis belum bisa dimuat." : "Could not load artist profile.")
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-8"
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
        <LoadingState label={isId ? "Memuat profil artis..." : "Loading artist..."} />
      ) : error || !detail ? (
        <ErrorState message={error || "Artis tidak ditemukan."} onRetry={load} />
      ) : (
        <>
          <header className="flex flex-col items-center text-center space-y-3">
            <div
              className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-2"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              {detail.picture && (
                <img src={detail.picture} alt={detail.name} className="w-full h-full object-cover" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
                {isId ? "Artis" : "Artist"}
              </p>
              <h1 className="font-display text-3xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>
                {detail.name}
              </h1>
              {detail.fans > 0 && (
                <p className="text-xs mt-1 tabular-nums" style={{ color: "var(--text-secondary)" }}>
                  {detail.fans.toLocaleString()} {isId ? "pendengar" : "fans"}
                </p>
              )}
            </div>
            <div className="flex items-center justify-center gap-2.5">
              {detail.topTracks.length > 0 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    void playTrack(detail.topTracks[0], detail.topTracks);
                    navigate("/now-playing");
                  }}
                  className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-full text-sm font-semibold cursor-pointer"
                  style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                >
                  <Play size={16} fill="currentColor" />
                  <span>{isId ? "Putar Populer" : "Play Top Tracks"}</span>
                </motion.button>
              )}
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() =>
                  toggleSaveArtist({
                    id: detail.id,
                    name: detail.name,
                    cover: detail.picture,
                  })
                }
                aria-label={
                  isArtistSaved(detail.id)
                    ? isId
                      ? "Hapus artis dari Pustaka"
                      : "Remove artist from Library"
                    : isId
                      ? "Simpan artis ke Pustaka"
                      : "Save artist to Library"
                }
                className="w-[42px] h-[42px] rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                style={{
                  borderColor: isArtistSaved(detail.id) ? "var(--accent)" : "var(--border)",
                  backgroundColor: "var(--surface)",
                  color: isArtistSaved(detail.id) ? "var(--accent)" : "var(--text-primary)",
                }}
              >
                <Heart size={18} fill={isArtistSaved(detail.id) ? "currentColor" : "none"} />
              </motion.button>
            </div>
          </header>

          {detail.topTracks.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {isId ? "Lagu Populer" : "Top Songs"}
              </h2>
              <div className="space-y-1">
                {detail.topTracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    queueContext={detail.topTracks}
                    onOpenNowPlaying={() => navigate("/now-playing")}
                  />
                ))}
              </div>
            </section>
          )}

          {detail.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {isId ? "Album & Single" : "Albums & Singles"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {detail.albums.map((al) => (
                  <motion.button
                    key={al.id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate(`/album/${al.id}`)}
                    className="text-left cursor-pointer"
                  >
                    <img
                      src={al.cover}
                      alt={al.title}
                      className="w-full aspect-square rounded-lg object-cover border mb-2"
                      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                      loading="lazy"
                    />
                    <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {al.title}
                    </p>
                    {al.releaseDate && (
                      <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                        {al.releaseDate.slice(0, 4)}
                      </p>
                    )}
                  </motion.button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </motion.div>
  );
};
