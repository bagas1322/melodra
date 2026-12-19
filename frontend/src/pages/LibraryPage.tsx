import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Disc3, Download, Heart, Image as ImageIcon, ListMusic, Pin, Plus, Share2, Trash2, Upload, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  downloadPlaylistOffline,
  generatePlaylistShareCardPng,
  getOfflinePlaylistMeta,
  removeOfflinePlaylist,
} from "../services/offlinePlaylist";
import {
  exportPlaylistAsCsv,
  exportPlaylistAsJson,
  parsePlaylistImportText,
  resolveImportedTracks,
} from "../services/playlistIO";
import { useMelodra } from "../store/useMelodraStore";
import { Playlist } from "../types/music";
import { ModalSheet } from "../components/common/ModalSheet";
import { ProfileAvatarMenu } from "../components/layout/ProfileAvatarMenu";

type FilterTab = "all" | "playlists" | "likes" | "artists" | "albums";

export const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    likes,
    savedAlbums: explicitAlbums,
    savedArtists: explicitArtists,
    playlists,
    createPlaylist,
    addTrackToPlaylist,
    togglePinPlaylist,
    deletePlaylist,
    showToast,
    settings,
  } = useMelodra();
  const isId = settings.language === "id";

  const [tab, setTab] = useState<FilterTab>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importName, setImportName] = useState("");
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState("");
  const [menuPlaylist, setMenuPlaylist] = useState<Playlist | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");

  const sortedPlaylists = useMemo(
    () =>
      [...playlists].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))),
    [playlists]
  );

  const startLongPress = (pl: Playlist) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setMenuPlaylist(pl);
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleSharePlaylist = async (pl: Playlist) => {
    const url = `${window.location.origin}/playlist/${encodeURIComponent(pl.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: pl.name, text: `${pl.name} · Melodra`, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast(isId ? "Tautan playlist disalin" : "Playlist link copied");
      }
    } catch {
      // User cancelled share dialog.
    }
    setMenuPlaylist(null);
  };

  // Library only reflects items explicitly liked or added to user playlists (never passive play history).
  const explicitTracks = useMemo(
    () => [...likes, ...playlists.flatMap((p) => p.tracks)],
    [likes, playlists]
  );

  const savedArtists = useMemo(() => {
    const map = new Map<string, { id: string; name: string; cover: string; count: number }>();
    explicitArtists.forEach((a) => {
      const key = (a.id || a.name).toLowerCase();
      map.set(key, { id: a.id, name: a.name, cover: a.cover, count: 0 });
    });
    explicitTracks.forEach((t) => {
      const key = (t.artistId || t.artist).toLowerCase();
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else
        map.set(key, {
          id: t.artistId || "",
          name: t.artist,
          cover: t.artistPicture || t.cover || "",
          count: 1,
        });
    });
    return Array.from(map.values());
  }, [explicitArtists, explicitTracks]);

  const savedAlbums = useMemo(() => {
    const map = new Map<string, { id: string; album: string; artist: string; cover: string }>();
    explicitAlbums.forEach((a) => {
      const key = (a.id || a.album).toLowerCase();
      map.set(key, { id: a.id, album: a.album, artist: a.artist, cover: a.cover });
    });
    explicitTracks.forEach((t) => {
      const key = (t.albumId || t.album).toLowerCase();
      if (t.album && !map.has(key)) {
        map.set(key, {
          id: t.albumId || "",
          album: t.album,
          artist: t.artist,
          cover: t.cover,
        });
      }
    });
    return Array.from(map.values());
  }, [explicitAlbums, explicitTracks]);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!importName.trim()) {
      setImportName(file.name.replace(/\.(csv|json|txt)$/i, ""));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImportText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleRunImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim() || importing) return;
    setImporting(true);
    setImportProgress(isId ? "Membaca daftar lagu..." : "Parsing tracks...");
    try {
      const parsed = parsePlaylistImportText(importText, importName.trim() || "Imported Playlist");
      const matched = await resolveImportedTracks(parsed, 25, (done, total) => {
        setImportProgress(
          isId ? `Mencocokkan lagu ${done}/${total}...` : `Matching tracks ${done}/${total}...`
        );
      });
      if (matched.length === 0) {
        showToast(isId ? "Tidak ada lagu yang cocok ditemukan" : "No matching tracks found");
        return;
      }
      const created = createPlaylist(parsed.name, parsed.description);
      matched.forEach((tr) => addTrackToPlaylist(created.id, tr));
      setImportText("");
      setImportName("");
      setImportOpen(false);
      showToast(
        isId
          ? `${matched.length} lagu berhasil diimpor`
          : `Imported ${matched.length} tracks`
      );
      navigate(`/playlist/${created.id}`);
    } finally {
      setImporting(false);
      setImportProgress("");
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = createPlaylist(name, desc);
    setName("");
    setDesc("");
    setCreateOpen(false);
    navigate(`/playlist/${created.id}`);
  };

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: isId ? "Semua" : "All" },
    { id: "playlists", label: "Playlist" },
    { id: "likes", label: isId ? "Disukai" : "Liked" },
    { id: "artists", label: isId ? "Artis" : "Artists" },
    { id: "albums", label: "Album" },
  ];

  const showLikes = tab === "all" || tab === "likes";
  const showPlaylists = tab === "all" || tab === "playlists";
  const showArtists = tab === "all" || tab === "artists";
  const showAlbums = tab === "all" || tab === "albums";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 space-y-6"
    >
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
          {isId ? "Pustaka" : "Library"}
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setImportOpen(true)}
            aria-label={isId ? "Import playlist" : "Import playlist"}
            className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-full border text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
          >
            <Upload size={15} />
            <span className="hidden sm:inline">Import</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Plus size={16} strokeWidth={2.2} />
            <span>{isId ? "Playlist Baru" : "New Playlist"}</span>
          </motion.button>
          <ProfileAvatarMenu />
        </div>
      </header>

      {/* Filter pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="relative px-4 min-h-[38px] rounded-full border text-xs sm:text-sm font-medium shrink-0 cursor-pointer"
              style={{
                borderColor: active ? "var(--text-primary)" : "var(--border)",
                color: active ? "var(--bg)" : "var(--text-primary)",
                backgroundColor: "var(--surface)",
              }}
            >
              {active && (
                <motion.span
                  layoutId="library-filter-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--text-primary)" }}
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Folder-style Grid: 2 cols mobile, 3 cols tablet, 4 cols desktop */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Liked Songs folder card */}
        {showLikes && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate("/liked")}
            className="text-left group cursor-pointer"
          >
            <div
              className="aspect-square w-full rounded-2xl flex items-center justify-center mb-2 border overflow-hidden"
              style={{ backgroundColor: "var(--accent)", borderColor: "transparent", color: "var(--accent-ink)" }}
            >
              <Heart size={42} strokeWidth={1.8} fill="currentColor" />
            </div>
            <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
              {isId ? "Lagu Disukai" : "Liked Songs"}
            </p>
            <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
              {likes.length} {isId ? "lagu" : "tracks"}
            </p>
          </motion.button>
        )}

        {/* User custom & saved playlists (supports right-click & mobile long-press menu) */}
        {showPlaylists &&
          sortedPlaylists.map((pl) => {
            const coverImg = pl.coverDataUrl || pl.coverUrl || pl.tracks[0]?.cover || "";
            return (
              <motion.button
                key={pl.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  if (longPressTriggeredRef.current) {
                    longPressTriggeredRef.current = false;
                    return;
                  }
                  navigate(`/playlist/${pl.id}`);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenuPlaylist(pl);
                }}
                onTouchStart={() => startLongPress(pl)}
                onTouchEnd={cancelLongPress}
                onTouchMove={cancelLongPress}
                className="text-left group cursor-pointer select-none"
              >
                <div
                  className="relative aspect-square w-full rounded-2xl overflow-hidden border mb-2 flex items-center justify-center"
                  style={{
                    backgroundColor: pl.coverColor || "var(--surface)",
                    borderColor: pl.pinned ? "var(--accent)" : "var(--border)",
                  }}
                >
                  {coverImg ? (
                    <img src={coverImg} alt={pl.name} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <ListMusic size={36} strokeWidth={1.6} style={{ color: "#F8F6F2", opacity: 0.85 }} />
                  )}
                  {pl.pinned && (
                    <span
                      className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                    >
                      <Pin size={12} fill="currentColor" />
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {pl.name}
                </p>
                <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                  {pl.pinned ? (isId ? "Disematkan · " : "Pinned · ") : "Playlist · "}
                  {pl.tracks.length} {isId ? "lagu" : "tracks"}
                </p>
              </motion.button>
            );
          })}

        {/* Saved Artists */}
        {showArtists &&
          savedArtists.map((ar) => (
            <motion.button
              key={ar.name}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() =>
                navigate(ar.id ? `/artist/${ar.id}` : `/search?q=${encodeURIComponent(ar.name)}`)
              }
              className="text-left group cursor-pointer"
            >
              <div
                className="aspect-square w-full rounded-2xl overflow-hidden border mb-2 flex items-center justify-center"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              >
                {ar.cover ? (
                  <img
                    src={ar.cover}
                    alt={ar.name}
                    className="w-full h-full object-cover rounded-full p-3"
                    loading="lazy"
                  />
                ) : (
                  <User size={36} strokeWidth={1.6} style={{ color: "var(--text-secondary)" }} />
                )}
              </div>
              <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                {ar.name}
              </p>
              <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                {isId ? "Artis" : "Artist"}
              </p>
            </motion.button>
          ))}

        {/* Saved Albums */}
        {showAlbums &&
          savedAlbums.map((al) => (
            <motion.button
              key={al.album}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() =>
                navigate(al.id ? `/album/${al.id}` : `/search?q=${encodeURIComponent(al.album)}`)
              }
              className="text-left group cursor-pointer"
            >
              <div
                className="aspect-square w-full rounded-2xl overflow-hidden border mb-2 flex items-center justify-center"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              >
                {al.cover ? (
                  <img src={al.cover} alt={al.album} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <Disc3 size={36} strokeWidth={1.6} style={{ color: "var(--text-secondary)" }} />
                )}
              </div>
              <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                {al.album}
              </p>
              <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                Album · {al.artist}
              </p>
            </motion.button>
          ))}
      </section>

      {/* Create Playlist Modal */}
      {/* Context / Long-press Playlist Actions */}
      <ModalSheet
        open={Boolean(menuPlaylist)}
        onClose={() => setMenuPlaylist(null)}
        title={menuPlaylist?.name || "Playlist"}
      >
        {menuPlaylist && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                togglePinPlaylist(menuPlaylist.id);
                setMenuPlaylist(null);
              }}
              className="w-full min-h-[46px] px-4 rounded-xl border flex items-center gap-3 text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
            >
              <Pin size={17} />
              <span>
                {menuPlaylist.pinned
                  ? isId
                    ? "Lepas Sematan"
                    : "Unpin Playlist"
                  : isId
                    ? "Pin ke Atas"
                    : "Pin to Top"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleSharePlaylist(menuPlaylist)}
              className="w-full min-h-[46px] px-4 rounded-xl border flex items-center gap-3 text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
            >
              <Share2 size={17} />
              <span>{isId ? "Bagikan Tautan Playlist" : "Share Playlist Link"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const pl = menuPlaylist;
                setMenuPlaylist(null);
                void generatePlaylistShareCardPng({
                  name: pl.name,
                  creator: pl.ownerName || (isId ? "Playlist kamu" : "Your playlist"),
                  cover: pl.coverDataUrl || pl.coverUrl || pl.tracks[0]?.cover || "",
                  coverColor: pl.coverColor,
                  tracks: pl.tracks,
                }).then(() => showToast(isId ? "Kartu share PNG disimpan" : "Share card PNG saved"));
              }}
              className="w-full min-h-[44px] px-4 rounded-xl border flex items-center gap-3 text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
            >
              <ImageIcon size={17} />
              <span>{isId ? "Kartu Share PNG (IG Story)" : "Share Card PNG (IG Story)"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const pl = menuPlaylist;
                const existing = getOfflinePlaylistMeta(pl.id);
                setMenuPlaylist(null);
                if (existing) {
                  void removeOfflinePlaylist(pl.id).then(() =>
                    showToast(isId ? "Cache offline dihapus" : "Offline cache removed")
                  );
                } else {
                  showToast(isId ? `Mengunduh ${pl.tracks.length} lagu...` : `Downloading ${pl.tracks.length} tracks...`);
                  void downloadPlaylistOffline(pl, settings.streamQuality).then((meta) =>
                    showToast(
                      isId
                        ? `Tersedia offline (${meta.cachedAudioCount}/${meta.trackCount})`
                        : `Offline ready (${meta.cachedAudioCount}/${meta.trackCount})`
                    )
                  );
                }
              }}
              className="w-full min-h-[44px] px-4 rounded-xl border flex items-center gap-3 text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
            >
              <Download size={17} />
              <span>
                {getOfflinePlaylistMeta(menuPlaylist.id)
                  ? isId
                    ? "Hapus Cache Offline"
                    : "Remove Offline Cache"
                  : isId
                    ? "Unduh Playlist (Offline)"
                    : "Download Playlist (Offline)"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportPlaylistAsJson(menuPlaylist);
                setMenuPlaylist(null);
                showToast(isId ? "Export JSON berhasil" : "Exported JSON");
              }}
              className="w-full min-h-[44px] px-4 rounded-xl border flex items-center gap-3 text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
            >
              <Download size={17} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportPlaylistAsCsv(menuPlaylist);
                setMenuPlaylist(null);
                showToast(isId ? "Export CSV berhasil" : "Exported CSV");
              }}
              className="w-full min-h-[44px] px-4 rounded-xl border flex items-center gap-3 text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
            >
              <Download size={17} />
              <span>Export CSV (Spotify)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                deletePlaylist(menuPlaylist.id);
                setMenuPlaylist(null);
              }}
              className="w-full min-h-[46px] px-4 rounded-xl border flex items-center gap-3 text-sm font-semibold cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "#e5484d" }}
            >
              <Trash2 size={17} />
              <span>{isId ? "Hapus Playlist" : "Delete Playlist"}</span>
            </button>
          </div>
        )}
      </ModalSheet>

      {/* Import Playlist (Spotify CSV / JSON / Plain text) */}
      <ModalSheet
        open={importOpen}
        onClose={() => !importing && setImportOpen(false)}
        title={isId ? "Import Playlist" : "Import Playlist"}
      >
        <form onSubmit={(e) => void handleRunImport(e)} className="space-y-3.5">
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Upload file .csv dari Spotify (Exportify / TuneMyMusic), .json Melodra, atau tempel daftar lagu (Judul - Artis per baris)."
              : "Upload a Spotify Exportify .csv, Melodra .json, or paste one 'Title - Artist' per line."}
          </p>
          <label
            className="w-full min-h-[42px] px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <Upload size={14} />
            <span>{isId ? "Pilih File (.csv / .json / .txt)" : "Choose File (.csv / .json / .txt)"}</span>
            <input type="file" accept=".csv,.json,.txt" onChange={handleImportFile} className="hidden" />
          </label>
          <input
            type="text"
            value={importName}
            onChange={(e) => setImportName(e.target.value)}
            placeholder={isId ? "Nama playlist (opsional)" : "Playlist name (optional)"}
            className="w-full px-3 min-h-[44px] rounded-xl border text-sm focus:border-[var(--accent)] focus:outline-none"
            style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
          />
          <textarea
            rows={5}
            required
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"Seberapa Pantas - Sheila On 7\nStuck - LANY"}
            className="w-full p-3 rounded-xl border text-xs font-mono focus:border-[var(--accent)] focus:outline-none"
            style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
          />
          {importProgress && (
            <p className="text-xs font-semibold text-center" style={{ color: "var(--accent)" }}>
              {importProgress}
            </p>
          )}
          <button
            type="submit"
            disabled={importing}
            className="w-full min-h-[46px] rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {importing
              ? isId
                ? "Mengimpor..."
                : "Importing..."
              : isId
                ? "Import & Cocokkan Lagu"
                : "Import & Match Tracks"}
          </button>
        </form>
      </ModalSheet>

      <ModalSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isId ? "Buat Playlist Baru" : "Create Playlist"}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Nama playlist" : "Playlist name"}
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isId ? "Contoh: Putar Malam" : "Example: Late Night"}
              className="w-full px-3 min-h-[46px] rounded-xl border text-sm focus:border-[var(--accent)] focus:outline-none"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Deskripsi (opsional)" : "Description (optional)"}
            </span>
            <textarea
              rows={2}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm focus:border-[var(--accent)] focus:outline-none"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {isId ? "Simpan Playlist" : "Save Playlist"}
          </button>
        </form>
      </ModalSheet>
    </motion.div>
  );
};
