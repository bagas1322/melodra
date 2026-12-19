import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { GENRES } from "../data/constants";
import { DiscoverPlaylist, fetchCharts, fetchDiscover, fetchGenreTracks } from "../services/api";
import { useMelodra } from "../store/useMelodraStore";
import { Track } from "../types/music";
import { EmptyState, ErrorState, LoadingState } from "../components/common/StateViews";
import { TrackRow } from "../components/common/TrackRow";
import { PlayIcon } from "../components/common/Icons";

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { history, playTrack, settings } = useMelodra();
  const isId = settings.language === "id";

  const [chartRegion, setChartRegion] = useState<"id" | "global">("id");
  const [charts, setCharts] = useState<Track[]>([]);
  const [chartsLoading, setChartsLoading] = useState(true);
  const [chartsError, setChartsError] = useState<string | null>(null);

  const [selectedGenre, setSelectedGenre] = useState<string>("pop");
  const [genreTracks, setGenreTracks] = useState<Track[]>([]);
  const [genreLoading, setGenreLoading] = useState(true);
  const [genreError, setGenreError] = useState<string | null>(null);
  const [artistPlaylists, setArtistPlaylists] = useState<DiscoverPlaylist[]>([]);

  const loadCharts = (region: "id" | "global") => {
    setChartsLoading(true);
    setChartsError(null);
    fetchCharts(region, 12)
      .then((res) => setCharts(res))
      .catch(() =>
        setChartsError(
          isId
            ? "Chart belum bisa dimuat. Periksa koneksi internet lalu coba lagi."
            : "Could not load charts. Check your internet connection and retry."
        )
      )
      .finally(() => setChartsLoading(false));
  };

  const loadGenre = (slug: string) => {
    setGenreLoading(true);
    setGenreError(null);
    fetchGenreTracks(slug, 10)
      .then((res) => setGenreTracks(res))
      .catch(() =>
        setGenreError(
          isId ? "Daftar genre gagal dimuat." : "Could not load genre tracks."
        )
      )
      .finally(() => setGenreLoading(false));
  };

  useEffect(() => {
    loadCharts(chartRegion);
  }, [chartRegion]);

  useEffect(() => {
    loadGenre(selectedGenre);
  }, [selectedGenre]);

  useEffect(() => {
    fetchDiscover()
      .then((res) => setArtistPlaylists((res.artistEssentials || []).slice(0, 6)))
      .catch(() => {
        // Keep Home resilient if discover endpoint is temporarily unavailable.
      });
  }, []);

  const recentTracks = useMemo(() => {
    const seen = new Set<string>();
    const list: Track[] = [];
    for (const entry of history) {
      if (!seen.has(entry.track.id)) {
        seen.add(entry.track.id);
        list.push(entry.track);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [history]);

  const monthLabel = new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date());

  const monthPlays = useMemo(() => {
    const now = new Date();
    return history.filter((h) => {
      const d = new Date(h.playedAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
  }, [history]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 space-y-10">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Melodra
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Streaming lagu penuh tanpa jeda iklan." : "Full-track music streaming without ad breaks."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/search")}
          className="hidden sm:inline-flex items-center px-4 min-h-[44px] rounded-lg border text-sm font-medium cursor-pointer"
          style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface)" }}
        >
          {isId ? "Cari lagu" : "Find music"}
        </button>
      </header>

      {/* Wrapped shortcut card */}
      {settings.monthlyWrappedReminder && (
        <section>
          <motion.button
            type="button"
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate("/wrapped")}
            className="w-full text-left rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer border"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                Wrapped {monthLabel}
              </p>
              <h2 className="font-display text-2xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>
                {monthPlays > 0
                  ? isId
                    ? `${monthPlays} putaran tercatat bulan ini`
                    : `${monthPlays} plays recorded this month`
                  : isId
                    ? "Mulai catat statistik mendengarkan"
                    : "Start tracking your listening stats"}
              </h2>
              <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
                {isId
                  ? "Buka ringkasan bulanan dan buat kartu poster solid siap bagikan."
                  : "Open your monthly summary and export solid poster cards."}
              </p>
            </div>
            <span
              className="inline-flex items-center justify-center px-4 min-h-[44px] rounded-lg text-sm font-medium shrink-0 self-start sm:self-center"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isId ? "Buka Wrapped" : "Open Wrapped"}
            </span>
          </motion.button>
        </section>
      )}

      {/* Recently Played */}
      {recentTracks.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Baru Diputar" : "Recently Played"}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {recentTracks.map((track) => (
              <motion.button
                key={track.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  void playTrack(track, recentTracks);
                  navigate("/now-playing");
                }}
                className="text-left group cursor-pointer"
              >
                <div
                  className="aspect-square rounded-lg overflow-hidden border mb-2"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                >
                  <img src={track.cover} alt={track.album || track.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
                  {track.title}
                </p>
                <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                  {track.artist}
                </p>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {/* Apple Music-style Popular Artist Playlists */}
      {artistPlaylists.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
                {isId ? "Playlist Artis Populer" : "Popular Artist Playlists"}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                {isId ? "Koleksi pilihan dari artis favorit dalam satu daftar putar." : "Curated essentials from popular artists."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/discover")}
              className="text-xs font-semibold shrink-0 cursor-pointer hover:opacity-80"
              style={{ color: "var(--accent)" }}
            >
              {isId ? "Lihat semua" : "See all"}
            </button>
          </div>
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {artistPlaylists.map((pl) => (
              <motion.button
                key={pl.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate(`/playlist/${encodeURIComponent(pl.id)}`)}
                className="w-[164px] sm:w-[184px] shrink-0 text-left rounded-2xl border p-2.5 flex flex-col gap-2.5 cursor-pointer transition-opacity hover:opacity-90 melodra-glass"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              >
                <div
                  className="aspect-square rounded-xl overflow-hidden border w-full"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
                >
                  <img
                    src={pl.cover}
                    alt={pl.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="min-w-0 px-0.5">
                  <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                    {pl.title}
                  </p>
                  <p className="text-[11px] truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {pl.trackCount} {isId ? "lagu" : "tracks"}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {/* Top Chart Indonesia & Global */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Top Chart
          </h2>
          <div className="inline-flex p-1 rounded-lg border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            {(
              [
                { id: "id", label: "Indonesia" },
                { id: "global", label: "Global" },
              ] as const
            ).map((tab) => {
              const active = chartRegion === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartRegion(tab.id)}
                  className="relative px-4 min-h-[38px] rounded-md text-xs font-semibold transition-colors cursor-pointer"
                  style={{
                    color: active ? "var(--accent-ink)" : "var(--text-secondary)",
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="home-chart-region-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md"
                      style={{ backgroundColor: "var(--accent)" }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {chartsLoading ? (
          <LoadingState label={isId ? "Memuat chart..." : "Loading charts..."} />
        ) : chartsError ? (
          <ErrorState message={chartsError} onRetry={() => loadCharts(chartRegion)} />
        ) : charts.length === 0 ? (
          <EmptyState
            title={isId ? "Chart kosong" : "No chart tracks"}
            description={isId ? "Tidak ada lagu yang kembali dari sumber katalog." : "No tracks returned from catalog."}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1">
            {charts.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={charts}
                onOpenNowPlaying={() => navigate("/now-playing")}
              />
            ))}
          </div>
        )}
      </section>

      {/* Genre filter & album/track picks */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Jelajah Genre" : "Browse by Genre"}
        </h2>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {GENRES.map((genre) => {
            const active = selectedGenre === genre.slug;
            return (
              <button
                key={genre.slug}
                type="button"
                onClick={() => setSelectedGenre(genre.slug)}
                className="px-4 min-h-[44px] rounded-full text-sm font-medium shrink-0 border transition-transform active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: active ? "var(--accent)" : "var(--surface)",
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  color: active ? "var(--accent-ink)" : "var(--text-primary)",
                }}
              >
                {genre.label}
              </button>
            );
          })}
        </div>

        {genreLoading ? (
          <LoadingState label={isId ? "Memuat rekomendasi genre..." : "Loading genre picks..."} />
        ) : genreError ? (
          <ErrorState message={genreError} onRetry={() => loadGenre(selectedGenre)} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {genreTracks.map((track) => (
              <motion.button
                key={track.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  void playTrack(track, genreTracks);
                  navigate("/now-playing");
                }}
                className="text-left rounded-xl p-3 border transition-colors cursor-pointer group"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              >
                <div className="relative aspect-square rounded-lg overflow-hidden mb-3" style={{ backgroundColor: "var(--bg)" }}>
                  <img src={track.cover} alt={track.album || track.title} className="w-full h-full object-cover" loading="lazy" />
                  <span
                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    <PlayIcon size={16} />
                  </span>
                </div>
                <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {track.title}
                </p>
                <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  {track.artist}
                </p>
                <p className="text-[11px] truncate mt-1" style={{ color: "var(--text-secondary)" }}>
                  {track.album}
                </p>
              </motion.button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
