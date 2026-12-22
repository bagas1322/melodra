import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpLeft, Camera, Check, Mic, MoreHorizontal, Plus, Search, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { GENRES } from "../data/constants";
import { fetchGenreTracks, searchCatalogGrouped } from "../services/api";
import { useMelodra } from "../store/useMelodraStore";
import { AlbumResult, ArtistResult, PlaylistResult, Track } from "../types/music";
import { EmptyState, ErrorState } from "../components/common/StateViews";
import { TrackListSkeleton } from "../components/common/SkeletonShimmer";
import { TrackMenu } from "../components/player/TrackMenu";

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramQuery = searchParams.get("q") || "";
  const paramGenre = searchParams.get("genre") || "";

  const {
    searchHistory,
    addSearchHistory,
    removeSearchHistoryItem,
    clearSearchHistory,
    playTrackWithSmartQueue,
    currentTrack,
    isLiked,
    toggleLike,
    settings,
  } = useMelodra();
  const isId = settings.language === "id";

  const [query, setQuery] = useState(paramQuery);
  const [activeGenreSlug, setActiveGenreSlug] = useState(paramGenre);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [artists, setArtists] = useState<ArtistResult[]>([]);
  const [albums, setAlbums] = useState<AlbumResult[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuTrackId, setMenuTrackId] = useState<string | null>(null);
  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [limit, setLimit] = useState(30);
  const [listening, setListening] = useState(false);
  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      alert(isId ? "Browser ini belum mendukung pencarian suara." : "Voice search not supported.");
      return;
    }
    try {
      const recog = new SR();
      recog.lang = isId ? "id-ID" : "en-US";
      recog.interimResults = false;
      setListening(true);
      recog.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) {
          applySearch(transcript.trim());
          addSearchHistory(transcript.trim());
        }
      };
      recog.onerror = () => setListening(false);
      recog.onend = () => setListening(false);
      recog.start();
    } catch {
      setListening(false);
    }
  };

  const handleQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const win = window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (img: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      };
      if (win.BarcodeDetector) {
        const bitmap = await createImageBitmap(file);
        const detector = new win.BarcodeDetector({ formats: ["qr_code"] });
        const codes = await detector.detect(bitmap);
        const raw = codes?.[0]?.rawValue?.trim() || "";
        if (raw) {
          if (raw.startsWith("http") && raw.includes("/")) {
            try {
              const url = new URL(raw);
              const q = url.searchParams.get("q");
              if (q) {
                applySearch(q);
                return;
              }
            } catch {
              // fall through to raw query
            }
          }
          applySearch(raw);
          return;
        }
      }
      alert(
        isId
          ? "QR tidak terbaca. Pastikan gambar QR jelas atau gunakan browser dengan BarcodeDetector."
          : "Could not read QR code from this image."
      );
    } catch {
      // ignore cancel
    } finally {
      e.target.value = "";
    }
  };

  // Sync input when navigated here with ?q= or ?genre= from another screen.
  useEffect(() => {
    setQuery(paramQuery);
    setActiveGenreSlug(paramGenre);
  }, [paramQuery, paramGenre]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed && !activeGenreSlug) {
      setTracks([]);
      setArtists([]);
      setAlbums([]);
      setPlaylists([]);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      setError(null);

      const task = activeGenreSlug
        ? Promise.all([
            fetchGenreTracks(activeGenreSlug, limit),
            searchCatalogGrouped(trimmed || activeGenreSlug, 16, ctrl.signal).catch(() => ({
              tracks: [],
              artists: [],
              albums: [],
              playlists: [],
            })),
          ]).then(([genreTracks, grouped]) => {
            setTracks(genreTracks.length > 0 ? genreTracks : grouped.tracks);
            setArtists(grouped.artists.slice(0, 4));
            setAlbums(grouped.albums.slice(0, 4));
            setPlaylists(grouped.playlists.slice(0, 3));
          })
        : searchCatalogGrouped(trimmed, limit, ctrl.signal).then((res) => {
            setTracks(res.tracks);
            setArtists(res.artists);
            setAlbums(res.albums);
            setPlaylists(res.playlists);
            addSearchHistory(trimmed);
          });

      task
        .catch((err) => {
          if ((err as Error).name !== "AbortError") {
            setError(
              isId
                ? "Pencarian gagal. Periksa koneksi internet lalu coba lagi."
                : "Search failed. Check your internet connection and retry."
            );
          }
        })
        .finally(() => setLoading(false));
    }, 240);

    return () => window.clearTimeout(timer);
  }, [query, activeGenreSlug, limit]);

  const applySearch = (q: string) => {
    setActiveGenreSlug("");
    setQuery(q);
    setSearchParams(q ? { q } : {}, { replace: true });
  };

  const applyGenre = (slug: string) => {
    const genre = GENRES.find((g) => g.slug === slug);
    if (!genre) return;
    setActiveGenreSlug(slug);
    setQuery(genre.query);
    setSearchParams({ genre: slug, q: genre.query }, { replace: true });
    addSearchHistory(genre.label);
  };

  const handleCancel = () => {
    setQuery("");
    setActiveGenreSlug("");
    setSearchParams({}, { replace: true });
  };

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const pool = new Set<string>();
    artists.forEach((a) => pool.add(a.name));
    tracks.slice(0, 3).forEach((t) => pool.add(`${t.title}`));
    searchHistory.forEach((h) => {
      if (h.toLowerCase().includes(q)) pool.add(h);
    });
    return Array.from(pool).filter((s) => s.toLowerCase() !== q).slice(0, 4);
  }, [artists, query, searchHistory, tracks]);

  const hasQueryOrGenre = Boolean(query.trim() || activeGenreSlug);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-8 space-y-6"
    >
      {/* Top Spotify-style search bar with clear × and Batal */}
      <header className="flex items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search
            size={18}
            strokeWidth={1.9}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "var(--text-secondary)" }}
          />
          <input
            type="text"
            inputMode="search"
            value={query}
            onChange={(e) => applySearch(e.target.value)}
            placeholder={
              isId ? "Apa yang ingin kamu putar?" : "What do you want to play?"
            }
            aria-label={isId ? "Cari lagu" : "Search music"}
            className="w-full min-h-[46px] pl-10 pr-28 rounded-xl border text-base focus:border-[var(--accent)] focus:outline-none"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={() => applySearch("")}
                aria-label="Hapus pencarian"
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: "var(--text-secondary)" }}
              >
                <X size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={handleVoiceSearch}
              aria-label={isId ? "Pencarian suara" : "Voice search"}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                listening ? "bg-red-500 text-white animate-pulse" : ""
              }`}
              style={!listening ? { color: "var(--text-secondary)" } : undefined}
            >
              <Mic size={16} />
            </button>
            <button
              type="button"
              onClick={() => qrInputRef.current?.click()}
              aria-label={isId ? "Pindai QR musik" : "Scan music QR"}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: "var(--text-secondary)" }}
            >
              <Camera size={16} />
            </button>
            <input
              ref={qrInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleQrFile(e)}
              className="hidden"
            />
          </div>
          {false && (
            <button
              type="button"
              onClick={() => applySearch("")}
              aria-label={isId ? "Hapus pencarian" : "Clear search"}
              className="w-10 h-10 absolute right-0.5 top-1/2 -translate-y-1/2 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: "var(--text-secondary)" }}
            >
              <X size={16} strokeWidth={2} />
            </button>
          )}
        </div>
        {hasQueryOrGenre && (
          <button
            type="button"
            onClick={handleCancel}
            className="px-2 min-h-[44px] text-sm font-medium shrink-0 cursor-pointer"
            style={{ color: "var(--text-primary)" }}
          >
            {isId ? "Batal" : "Cancel"}
          </button>
        )}
      </header>

      {hasQueryOrGenre ? (
        <div className="space-y-4">
          {/* 1. Suggestions list right under search bar */}
          {suggestions.length > 0 && (
            <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
              {suggestions.map((s) => (
                <li key={s} className="flex items-center justify-between gap-2" style={{ borderColor: "var(--border)" }}>
                  <button
                    type="button"
                    onClick={() => applySearch(s)}
                    className="flex items-center gap-3 flex-1 min-w-0 py-3 text-left cursor-pointer"
                  >
                    <Search size={16} strokeWidth={1.8} style={{ color: "var(--text-secondary)" }} className="shrink-0" />
                    <span className="text-sm truncate" style={{ color: "var(--text-primary)" }}>
                      {s}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applySearch(s)}
                    aria-label={`Isi otomatis ${s}`}
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <ArrowUpLeft size={16} strokeWidth={1.8} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* 2. Mixed relevant results list */}
          {loading ? (
            <TrackListSkeleton count={7} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => (activeGenreSlug ? applyGenre(activeGenreSlug) : applySearch(query))} />
          ) : tracks.length === 0 && artists.length === 0 && albums.length === 0 && playlists.length === 0 ? (
            <EmptyState
              title={isId ? "Tidak ada hasil" : "No results found"}
              description={
                isId
                  ? `Tidak menemukan hasil untuk "${query}". Coba kata kunci lain.`
                  : `Nothing matched "${query}". Try another keyword.`
              }
            />
          ) : (
            <motion.div
              initial="hidden"
              animate="show"
              variants={{
                hidden: { opacity: 0 },
                show: { opacity: 1, transition: { staggerChildren: 0.025 } },
              }}
              className="space-y-1"
            >
              {/* Playlists -> /playlist/:id */}
              {playlists.slice(0, 3).map((pl) => (
                <motion.button
                  key={pl.id}
                  variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                  type="button"
                  onClick={() => navigate(`/playlist/${pl.id}`)}
                  className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl text-left cursor-pointer hover:opacity-90"
                >
                  <img
                    src={pl.cover}
                    alt={pl.title}
                    className="w-12 h-12 rounded-md object-cover shrink-0 border"
                    style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {pl.title}
                    </p>
                    <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      Playlist · {pl.creator}
                    </p>
                  </div>
                </motion.button>
              ))}

              {/* Artists -> /artist/:id */}
              {artists.slice(0, 3).map((artist) => (
                <motion.button
                  key={artist.id}
                  variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                  type="button"
                  onClick={() => navigate(`/artist/${artist.id}`)}
                  className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl text-left cursor-pointer hover:opacity-90"
                >
                  <div
                    className="w-12 h-12 rounded-full overflow-hidden shrink-0 border flex items-center justify-center font-bold"
                    style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-secondary)" }}
                  >
                    {artist.picture ? (
                      <img src={artist.picture} alt={artist.name} className="w-full h-full object-cover" />
                    ) : (
                      artist.name[0]?.toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {artist.name}
                    </p>
                    <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      {isId ? "Artis" : "Artist"}
                    </p>
                  </div>
                </motion.button>
              ))}

              {/* Albums -> /album/:id */}
              {albums.slice(0, 3).map((album) => (
                <motion.button
                  key={album.id}
                  variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                  type="button"
                  onClick={() => navigate(`/album/${album.id}`)}
                  className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl text-left cursor-pointer hover:opacity-90"
                >
                  <img
                    src={album.cover}
                    alt={album.title}
                    className="w-12 h-12 rounded-md object-cover shrink-0 border"
                    style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {album.title}
                    </p>
                    <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      Album · {album.artist}
                    </p>
                  </div>
                </motion.button>
              ))}

              {/* Tracks with quick +/check and ⋯ actions */}
              {tracks.map((track) => {
                const active = currentTrack?.id === track.id;
                const liked = isLiked(track.id);
                const menuOpen = menuTrackId === track.id;
                return (
                  <motion.div
                    key={track.id}
                    variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                    className="relative flex items-center gap-2.5 px-2 py-2 rounded-xl"
                    style={{ backgroundColor: active ? "var(--surface-raised)" : "transparent" }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        void playTrackWithSmartQueue(track);
                        navigate("/now-playing");
                      }}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <img
                        src={track.cover}
                        alt={track.album || track.title}
                        className="w-12 h-12 rounded-md object-cover shrink-0 border"
                        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                        loading="lazy"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-sm font-semibold truncate"
                          style={{ color: active ? "var(--accent)" : "var(--text-primary)" }}
                        >
                          {track.title}
                        </p>
                        <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                          {isId ? "Lagu" : "Song"} · {track.artist}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleLike(track)}
                      aria-label={liked ? "Hapus dari Disukai" : "Simpan ke Disukai"}
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90"
                      style={{ color: liked ? "var(--accent)" : "var(--text-secondary)" }}
                    >
                      {liked ? <Check size={18} strokeWidth={2.2} /> : <Plus size={18} strokeWidth={2} />}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        setMenuAnchorEl(e.currentTarget);
                        setMenuTrackId(menuOpen ? null : track.id);
                      }}
                      aria-label="Opsi lagu"
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <MoreHorizontal size={18} strokeWidth={2} />
                    </button>

                    <TrackMenu
                      open={menuOpen}
                      onClose={() => setMenuTrackId(null)}
                      track={track}
                      anchorEl={menuAnchorEl}
                    />
                  </motion.div>
                );
              })}

              {tracks.length >= 25 && limit < 50 && (
                <div className="pt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setLimit(50)}
                    className="px-5 min-h-[42px] rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: "var(--surface)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {isId ? "Muat lebih banyak" : "Load more"}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </div>
      ) : (
        <>
          {searchHistory.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                  {isId ? "Riwayat Pencarian" : "Recent Searches"}
                </h2>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs font-medium min-h-[36px] px-2 cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {isId ? "Hapus semua" : "Clear all"}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchHistory.map((item) => (
                  <div
                    key={item}
                    className="inline-flex items-center rounded-full border pl-3.5 pr-1 min-h-[38px]"
                    style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
                  >
                    <button
                      type="button"
                      onClick={() => applySearch(item)}
                      className="text-xs pr-1.5 cursor-pointer"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSearchHistoryItem(item)}
                      aria-label={`Hapus ${item}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <X size={13} strokeWidth={2} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Spotify-style "Browse all" vibrant genre/mood grid */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              {isId ? "Jelajahi Semua" : "Browse all"}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {[
                { slug: "pop", label: "Pop", bg: "#E1118C", sub: "Top Hits" },
                { slug: "indie", label: "Indie", bg: "#509BF5", sub: "Alt & Local" },
                { slug: "rnb", label: "R&B", bg: "#B02897", sub: "Soul & Smooth" },
                { slug: "hip-hop", label: "Hip-Hop", bg: "#BA5D07", sub: "Rap & Trap" },
                { slug: "dj-remix", label: "DJ & Remix", bg: "#148A08", sub: "Club & EDM" },
                { slug: "acoustic", label: "Akustik", bg: "#608108", sub: "Warm & Chill" },
                { slug: "rock", label: "Rock", bg: "#E61E32", sub: "Classics" },
                { slug: "jazz", label: "Jazz", bg: "#477D95", sub: "Late Night" },
                { slug: "lofi", label: "Lo-Fi", bg: "#8D67AB", sub: "Focus Beats" },
                { slug: "kpop", label: "K-Pop", bg: "#E8115B", sub: "Seoul Hits" },
                { slug: "indonesia", label: "Musik ID", bg: "#1E3264", sub: "Nasional" },
                { slug: "dangdut", label: "Koplo", bg: "#0D73EC", sub: "Viral ID" },
              ].map((tile) => (
                <motion.button
                  key={tile.slug}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    if (GENRES.some((g) => g.slug === tile.slug)) {
                      applyGenre(tile.slug);
                    } else {
                      applySearch(tile.label);
                    }
                  }}
                  className="relative h-28 sm:h-32 rounded-xl p-4 flex flex-col justify-start text-left cursor-pointer overflow-hidden border border-white/10"
                  style={{ backgroundColor: tile.bg, color: "#FFFFFF" }}
                >
                  <span className="font-display text-lg sm:text-xl font-bold tracking-tight relative z-10 leading-tight">
                    {tile.label}
                  </span>
                  <span className="text-[11px] font-medium text-white/80 relative z-10 mt-0.5">
                    {tile.sub}
                  </span>
                  {/* Tilted Spotify-style decorative card in bottom-right corner */}
                  <div
                    aria-hidden="true"
                    className="absolute -right-3 -bottom-3 w-16 h-16 sm:w-20 sm:h-20 rounded-lg rotate-[24deg] flex items-center justify-center font-display font-bold text-xs tracking-wider shadow-xl border border-white/25"
                    style={{
                      background: "linear-gradient(135deg, rgba(255,255,255,0.34), rgba(0,0,0,0.28))",
                    }}
                  >
                    {tile.label.slice(0, 3).toUpperCase()}
                  </div>
                </motion.button>
              ))}
            </div>
          </section>
        </>
      )}
    </motion.div>
  );
};
