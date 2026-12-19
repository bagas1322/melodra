import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Disc3, Globe2, MapPin, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DiscoverPayload, DiscoverPlaylist, fetchDiscover, searchCatalogGrouped } from "../services/api";
import { useMelodra } from "../store/useMelodraStore";
import { ErrorState, LoadingState } from "../components/common/StateViews";

type DiscoverTab = "all" | "internasional" | "nasional" | "dj" | "artis";

interface PlaylistSectionProps {
  title: string;
  subtitle: string;
  items: DiscoverPlaylist[];
  onOpen: (id: string) => void;
  isId: boolean;
}

const PlaylistGridSection: React.FC<PlaylistSectionProps> = ({
  title,
  subtitle,
  items,
  onOpen,
  isId,
}) => {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3.5">
      <div>
        <h2 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          {title}
        </h2>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
          {subtitle}
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {items.map((pl) => (
          <motion.button
            key={pl.id}
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onOpen(pl.id)}
            className="text-left rounded-2xl border p-2.5 flex flex-col gap-2.5 cursor-pointer transition-opacity hover:opacity-90 melodra-glass"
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
                {pl.creator} · {pl.trackCount} {isId ? "lagu" : "tracks"}
              </p>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
};

export const DiscoverPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings } = useMelodra();
  const isId = settings.language === "id";

  const [tab, setTab] = useState<DiscoverTab>("all");
  const [data, setData] = useState<DiscoverPayload | null>(null);
  const [officialArtists, setOfficialArtists] = useState<DiscoverPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const FEATURED_ARTIST_QUERIES = [
    "Sheila On 7",
    "Tulus",
    "Hindia",
    "Dewa 19",
    "Bernadya",
    "NIKI",
    "The Weeknd",
    "Billie Eilish",
    "Bruno Mars",
    "Sabrina Carpenter",
  ];

  const load = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      fetchDiscover(),
      Promise.allSettled(FEATURED_ARTIST_QUERIES.map((q) => searchCatalogGrouped(q, 2))),
    ])
      .then(([discoverData, artistRes]) => {
        setData(discoverData);
        const mapped: DiscoverPlaylist[] = [];
        const seen = new Set<string>();
        artistRes.forEach((res, idx) => {
          if (res.status !== "fulfilled") return;
          const match =
            res.value.artists.find(
              (a) => a.name.toLowerCase() === FEATURED_ARTIST_QUERIES[idx].toLowerCase()
            ) || res.value.artists[0];
          if (!match || !match.picture || seen.has(match.id)) return;
          seen.add(match.id);
          mapped.push({
            id: `artist:${match.id}`,
            title: `${match.name} — Essentials`,
            creator: "YouTube Music · Official Artist",
            cover: match.picture,
            trackCount: 25,
          });
        });
        setOfficialArtists(mapped);
      })
      .catch(() =>
        setError(
          isId
            ? "Rekomendasi playlist belum bisa dimuat. Periksa koneksi internet lalu coba lagi."
            : "Could not load recommended playlists. Check your connection and retry."
        )
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const tabs: { id: DiscoverTab; label: string; Icon: React.ElementType }[] = [
    { id: "all", label: isId ? "Semua" : "All", Icon: Sparkles },
    { id: "internasional", label: isId ? "Internasional" : "International", Icon: Globe2 },
    { id: "nasional", label: isId ? "Nasional" : "Indonesian", Icon: MapPin },
    { id: "dj", label: "DJ & Remix", Icon: Disc3 },
    { id: "artis", label: isId ? "Artis" : "Artists", Icon: Sparkles },
  ];

  const openPlaylist = (id: string) => {
    if (id.startsWith("artist:")) {
      navigate(`/artist/${encodeURIComponent(id.replace("artist:", ""))}`);
      return;
    }
    navigate(`/playlist/${encodeURIComponent(id)}`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-7"
    >
      <header className="space-y-1.5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
          {isId ? "Rekomendasi" : "Discover"}
        </h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          {isId
            ? "Kurasi playlist internasional, nasional, DJ & remix, serta koleksi artis pilihan."
            : "Curated international, Indonesian, DJ & remix, and artist essentials playlists."}
        </p>
      </header>

      {/* Filter pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full border text-xs sm:text-sm font-medium shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? "var(--accent)" : "var(--surface)",
                borderColor: active ? "var(--accent)" : "var(--border)",
                color: active ? "var(--accent-ink)" : "var(--text-primary)",
              }}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingState label={isId ? "Memuat rekomendasi playlist..." : "Loading playlists..."} />
      ) : error || !data ? (
        <ErrorState message={error || "Playlist belum tersedia."} onRetry={load} />
      ) : (
        <div className="space-y-10">
          {(tab === "all" || tab === "artis") && (
            <PlaylistGridSection
              title={isId ? "Playlist Artis Resmi (YouTube Music)" : "Official Artist Playlists"}
              subtitle={
                isId
                  ? "Langsung dari profil resmi musisi — bukan playlist buatan pengguna lain."
                  : "Direct from official artist profiles, not user-made playlists."
              }
              items={
                officialArtists.length > 0
                  ? officialArtists
                  : (data.artistEssentials || []).filter((pl) => pl.id.startsWith("artist:"))
              }
              onOpen={openPlaylist}
              isId={isId}
            />
          )}

          {(tab === "all" || tab === "nasional") && (
            <PlaylistGridSection
              title={isId ? "Nasional & Indonesia" : "Indonesian Picks"}
              subtitle={
                isId
                  ? "Hits pop, indie, dan lagu favorit tanah air."
                  : "Top Indonesian pop, indie, and chart favorites."
              }
              items={data.nasional}
              onOpen={openPlaylist}
              isId={isId}
            />
          )}

          {(tab === "all" || tab === "internasional") && (
            <PlaylistGridSection
              title={isId ? "Internasional & Global" : "International Hits"}
              subtitle={
                isId
                  ? "Deretan playlist populer dunia lintas genre."
                  : "Popular global playlists across genres."
              }
              items={data.internasional}
              onOpen={openPlaylist}
              isId={isId}
            />
          )}

          {(tab === "all" || tab === "dj") && (
            <PlaylistGridSection
              title={isId ? "DJ, Remix & Club" : "DJ, Remix & Club"}
              subtitle={
                isId
                  ? "Mix energi tinggi, EDM festival, dan DJ remix viral."
                  : "High-energy mixes, festival EDM, and viral DJ remixes."
              }
              items={data.dj}
              onOpen={openPlaylist}
              isId={isId}
            />
          )}
        </div>
      )}
    </motion.div>
  );
};
