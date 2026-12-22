import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, Disc3, Play, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { GENRES } from "../data/constants";
import { DiscoverPlaylist, fetchCharts, fetchDiscover, fetchGenreTracks } from "../services/api";
import { useT } from "../i18n/translations";
import { useMelodra } from "../store/useMelodraStore";
import { Track } from "../types/music";
import { EmptyState, ErrorState, LoadingState } from "../components/common/StateViews";
import { ProfileAvatarMenu } from "../components/layout/ProfileAvatarMenu";
import { TrackRow } from "../components/common/TrackRow";
import { CurtainReveal } from "../components/motion/CurtainReveal";
import { TiltCard } from "../components/motion/TiltCard";
import { CardRowSkeleton } from "../components/common/SkeletonShimmer";
import { PlayIcon } from "../components/common/Icons";

const TRENDING_COUNTRIES: { code: string; label: string; flag: string }[] = [
  { code: "id", label: "Indonesia", flag: "ID" },
  { code: "global", label: "Global", flag: "GL" },
  { code: "us", label: "Amerika Serikat (US)", flag: "US" },
  { code: "jp", label: "Jepang", flag: "JP" },
  { code: "kr", label: "Korea Selatan", flag: "KR" },
  { code: "gb", label: "Inggris (UK)", flag: "UK" },
  { code: "au", label: "Australia", flag: "AU" },
  { code: "my", label: "Malaysia", flag: "MY" },
  { code: "sg", label: "Singapura", flag: "SG" },
  { code: "ph", label: "Filipina", flag: "PH" },
  { code: "th", label: "Thailand", flag: "TH" },
  { code: "de", label: "Jerman", flag: "DE" },
  { code: "fr", label: "Prancis", flag: "FR" },
  { code: "es", label: "Spanyol", flag: "ES" },
  { code: "br", label: "Brasil", flag: "BR" },
  { code: "in", label: "India", flag: "IN" },
  { code: "nl", label: "Eropa", flag: "EU" },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { history, playTrack, settings } = useMelodra();
  const isId = settings.language === "id";
  const t = useT(settings.language);

  const [chartRegion, setChartRegion] = useState<"id" | "global">("id");
  const [trendingCountry, setTrendingCountry] = useState<string>("id");
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [charts, setCharts] = useState<Track[]>([]);
  const [chartsLoading, setChartsLoading] = useState(true);
  const [chartsError, setChartsError] = useState<string | null>(null);

  const [selectedGenre, setSelectedGenre] = useState<string>("pop");
  const [genreTracks, setGenreTracks] = useState<Track[]>([]);
  const [genreLoading, setGenreLoading] = useState(true);
  const [genreError, setGenreError] = useState<string | null>(null);
  const [artistPlaylists, setArtistPlaylists] = useState<DiscoverPlaylist[]>([]);
  const recentScrollRef = useRef<HTMLDivElement | null>(null);
  const trendingScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollRecent = (dir: -1 | 1) => {
    const el = recentScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  const scrollTrending = (dir: -1 | 1) => {
    const el = trendingScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 360, behavior: "smooth" });
  };

  const loadCharts = (region: "id" | "global") => {
    setChartsLoading(true);
    setChartsError(null);
    // Fetch a larger pool (30 — matches API max) and shuffle dynamically so every refresh feels fresh
    fetchCharts(region, 30)
      .then((res) => {
        // Hide abnormal long tracks (> 600s) from Trending pool
        const pool = res.filter((t) => !t.duration || t.duration <= 600);
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        setCharts(pool.slice(0, 12));
      })
      .catch(() =>
        setChartsError(
          isId
            ? "Chart belum bisa dimuat. Periksa koneksi internet lalu coba lagi."
            : "Could not load charts. Check your internet connection and retry."
        )
      )
      .finally(() => setChartsLoading(false));
  };

  const loadTrendingByCountry = async (code: string) => {
    setTrendingCountry(code);
    setChartsLoading(true);
    setChartsError(null);
    if (code === "id" || code === "global") {
      setChartRegion(code);
      loadCharts(code);
      return;
    }
    try {
      const resp = await fetch(`https://itunes.apple.com/${code}/rss/topsongs/limit=25/json`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as {
        feed?: {
          entry?: Array<{
            id?: { attributes?: { "im:id"?: string } };
            "im:name"?: { label?: string };
            "im:artist"?: { label?: string };
            "im:collection"?: { "im:name"?: { label?: string } };
            "im:image"?: Array<{ label?: string }>;
          }>;
        };
      };
      const entries = json.feed?.entry || [];
      const mapped: Track[] = entries.map((e, i) => {
        const imgs = e["im:image"] || [];
        const rawCover = imgs[imgs.length - 1]?.label || "";
        const hiCover = rawCover.replace(/\/\d+x\d+bb\./, "/600x600bb.");
        return {
          id: `it_${code}_${e.id?.attributes?.["im:id"] || i}`,
          title: e["im:name"]?.label || "Track",
          artist: e["im:artist"]?.label || "Artist",
          album: e["im:collection"]?.["im:name"]?.label || "",
          cover: hiCover || rawCover,
          duration: 210,
          genre: "",
          source: "itunes",
        };
      });
      if (mapped.length > 0) {
        setCharts(mapped.slice(0, 12));
        setChartsLoading(false);
        return;
      }
      loadCharts("global");
    } catch {
      loadCharts("global");
    }
  };

  const activeCountryObj =
    TRENDING_COUNTRIES.find((c) => c.code === trendingCountry) || TRENDING_COUNTRIES[0];
  const filteredCountries = TRENDING_COUNTRIES.filter((c) =>
    `${c.label} ${c.flag}`.toLowerCase().includes(countrySearch.trim().toLowerCase())
  );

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
      if (list.length >= 10) break;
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
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Melodra
          </h1>
          <p className="text-xs sm:text-sm mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Streaming lagu penuh tanpa jeda iklan." : "Full-track music streaming without ad breaks."}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate("/search")}
            className="hidden sm:inline-flex items-center px-4 min-h-[40px] rounded-lg border text-sm font-medium cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface)" }}
          >
            {isId ? "Cari lagu" : "Find music"}
          </button>
          <ProfileAvatarMenu />
        </div>
      </header>

      {/* Jelajah Negara — Quick Country Discovery Chips */}
      <section className="space-y-2.5">
        <h2 className="font-display text-base font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
          {isId ? "Jelajah Negara" : "Explore by Country"}
        </h2>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { code: "id", label: "Indonesia" },
            { code: "kr", label: "Korea Selatan" },
            { code: "jp", label: "Jepang" },
            { code: "us", label: "Barat / US" },
            { code: "gb", label: "Inggris" },
            { code: "nl", label: "Eropa" },
          ].map((ct) => {
            const active = trendingCountry === ct.code;
            return (
              <button
                key={ct.code}
                type="button"
                onClick={() => void loadTrendingByCountry(ct.code)}
                className="px-4 min-h-[36px] rounded-full border text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? "var(--accent)" : "var(--surface)",
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  color: active ? "var(--accent-ink)" : "var(--text-primary)",
                }}
              >
                {ct.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Trending Sekarang — Elevated Swipeable Editorial Carousel */}
      {chartsLoading ? (
        <section className="space-y-3.5">
          <div className="h-6 w-44 rounded-lg skeleton-shimmer" />
          <CardRowSkeleton count={5} />
        </section>
      ) : charts.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div>
                <CurtainReveal immediate>
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
                    {isId ? "Trending Sekarang" : "Trending Now"}
                  </h2>
                </CurtainReveal>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  {isId ? "Paling banyak diputar minggu ini" : "Most played tracks this week"}
                </p>
              </div>

              {/* Multi-Country Trending Dropdown + Search */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCountryDropdownOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full border text-xs font-semibold cursor-pointer"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  <span className="text-[10px] font-mono opacity-65">{activeCountryObj.flag}</span>
                  <span>{activeCountryObj.label}</span>
                  <ChevronDown size={14} />
                </button>

                {countryDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setCountryDropdownOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className="absolute left-0 mt-2 z-40 w-60 rounded-2xl border p-2 shadow-2xl space-y-2"
                      style={{
                        backgroundColor: "rgba(255,255,255,0.94)",
                        borderColor: "var(--border)",
                        backdropFilter: "blur(24px) saturate(180%)",
                        WebkitBackdropFilter: "blur(24px) saturate(180%)",
                      }}
                    >
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/5">
                        <Search size={13} className="text-neutral-500 shrink-0" />
                        <input
                          type="text"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder={isId ? "Cari negara atau wilayah..." : "Search country..."}
                          className="w-full bg-transparent text-xs outline-none text-[#17181A] placeholder:text-neutral-500"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto no-scrollbar space-y-0.5">
                        {filteredCountries.map((c) => {
                          const active = c.code === trendingCountry;
                          return (
                            <button
                              key={c.code}
                              type="button"
                              onClick={() => {
                                setCountryDropdownOpen(false);
                                setCountrySearch("");
                                void loadTrendingByCountry(c.code);
                              }}
                              className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between gap-2 cursor-pointer hover:bg-black/5"
                              style={{
                                backgroundColor: active ? "rgba(0,0,0,0.08)" : "transparent",
                                color: "#17181A",
                              }}
                            >
                              <span className="truncate">{c.label}</span>
                              <span className="text-[10px] font-mono opacity-60">{c.flag}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollTrending(-1)}
                aria-label="Geser kiri"
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => scrollTrending(1)}
                aria-label="Geser kanan"
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div
            ref={trendingScrollRef}
            className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth pb-1.5"
          >
            {charts.slice(0, 10).map((track, idx) => (
              <TiltCard key={`trending-${track.id}`} className="w-[184px] sm:w-[214px] shrink-0 snap-start rounded-2xl">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    void playTrack(track, charts);
                    navigate("/now-playing");
                  }}
                  className="trending-card group relative w-full rounded-2xl overflow-hidden border text-left cursor-pointer melodra-glass flex flex-col"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface)",
                    boxShadow: "0 8px 24px rgba(15,23,42,0.06)",
                  }}
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-neutral-200">
                    <img
                      src={track.cover}
                      alt={track.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 will-change-transform"
                    />
                    {/* Rank badge */}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-black/60 text-white tracking-wide">
                      #{idx + 1}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
                    <span
                      className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105"
                      style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                    >
                      <Play size={14} fill="currentColor" className="translate-x-[1px]" />
                    </span>
                  </div>
                  <div className="p-3 flex flex-col gap-0.5 flex-1">
                    <p className="font-display text-[13.5px] font-bold truncate leading-snug" style={{ color: "var(--text-primary)" }}>
                      {track.title}
                    </p>
                    <p className="text-[11.5px] truncate" style={{ color: "var(--text-secondary)" }}>
                      {track.artist}
                    </p>
                  </div>
                </motion.button>
              </TiltCard>
            ))}
          </div>
        </section>
      )}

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

      {/* Recently Played — Horizontal Carousel capped at 10 items with arrow buttons */}
      {recentTracks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {t.recentlyPlayed}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRecent(-1)}
                aria-label="Geser kiri"
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => scrollRecent(1)}
                aria-label="Geser kanan"
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div
            ref={recentScrollRef}
            className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 scroll-smooth"
          >
            {recentTracks.map((track) => (
              <motion.button
                key={track.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  void playTrack(track, recentTracks);
                  navigate("/now-playing");
                }}
                className="w-[144px] sm:w-[164px] shrink-0 text-left group cursor-pointer"
              >
                <div
                  className="aspect-square rounded-xl overflow-hidden border mb-2"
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

      {/* Auto-generated "Your Top Songs 2026" Wrapped Playlist Card */}
      {history.length >= 1 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            {t.madeForYou}
          </h2>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/wrapped")}
            className="w-full sm:max-w-sm text-left rounded-2xl border p-4 flex items-center gap-4 cursor-pointer overflow-hidden relative"
            style={{
              background: "linear-gradient(135deg, #1E1B4B 0%, #7C3AED 55%, #EC4899 100%)",
              borderColor: "rgba(255,255,255,0.2)",
              color: "#FFFFFF",
            }}
          >
            <div className="w-16 h-16 rounded-xl bg-white/15 backdrop-blur flex flex-col items-center justify-center shrink-0 border border-white/25">
              <Disc3 size={24} />
              <span className="text-[10px] font-bold tracking-wider mt-0.5">{new Date().getFullYear()}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/80">
                Melodra Wrapped
              </p>
              <p className="font-display text-lg font-bold truncate">
                Your Top Songs {new Date().getFullYear()}
              </p>
              <p className="text-xs text-white/80 truncate mt-0.5">
                {history.length} {isId ? "putaran tercatat · Lihat Story" : "plays recorded · Open Story"}
              </p>
            </div>
          </motion.button>
        </section>
      )}

      {/* Spotify Radio-style Popular Artist Playlists */}
      {artistPlaylists.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
                {isId ? "Radio & Playlist Artis Populer" : "Popular Artist Radio"}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                {isId ? "Kurasi terbaik dari artis favoritmu." : "Curated stations from popular artists."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/discover")}
              className="text-xs font-semibold shrink-0 cursor-pointer hover:opacity-80"
              style={{ color: "var(--accent)" }}
            >
              {t.seeAll}
            </button>
          </div>
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {artistPlaylists.map((pl, idx) => {
              const cardColors = ["#F4A582", "#9CC5F8", "#8BE6CA", "#9CF2A6", "#E5C67E", "#D6A8F5"];
              const bg = cardColors[idx % cardColors.length];
              return (
                <motion.button
                  key={pl.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    if (pl.id.startsWith("artist:")) {
                      navigate(`/artist/${encodeURIComponent(pl.id.replace("artist:", ""))}`);
                      return;
                    }
                    navigate(`/playlist/${encodeURIComponent(pl.id)}`);
                  }}
                  className="w-[172px] sm:w-[188px] shrink-0 text-left rounded-2xl p-3 flex flex-col gap-3 cursor-pointer group transition-transform hover:-translate-y-0.5"
                  style={{ backgroundColor: bg, color: "#111113" }}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest opacity-80">
                    <span>MELODRA</span>
                    <span>RADIO</span>
                  </div>
                  <div className="relative h-24 flex items-center justify-center">
                    <img
                      src={pl.cover}
                      alt=""
                      className="w-14 h-14 rounded-full object-cover opacity-75 -mr-5 border-2 border-black/10"
                      loading="lazy"
                    />
                    <img
                      src={pl.cover}
                      alt={pl.title}
                      className="relative z-10 w-20 h-20 rounded-full object-cover shadow-xl border-2 border-white/70"
                      loading="lazy"
                    />
                    <img
                      src={pl.cover}
                      alt=""
                      className="w-14 h-14 rounded-full object-cover opacity-75 -ml-5 border-2 border-black/10"
                      loading="lazy"
                    />
                    <span className="absolute right-1 bottom-0 z-20 w-9 h-9 rounded-full bg-black text-white flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play size={15} fill="currentColor" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold truncate leading-tight">
                      {pl.title}
                    </p>
                    <p className="text-[11px] font-medium opacity-75 truncate mt-0.5">
                      {pl.trackCount} {isId ? "lagu pilihan" : "tracks"}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}

      {/* Top Chart Indonesia & Global */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            {t.topChart}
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
