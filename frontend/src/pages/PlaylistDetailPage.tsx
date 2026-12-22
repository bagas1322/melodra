import React, { useEffect, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Download,
  Image as ImageIcon,
  Link2,
  ListMusic,
  Pencil,
  Play,
  Share2,
  Trash2,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { BANNER_COLOR_OPTIONS } from "../data/constants";
import { fetchPlaylistDetail, PlaylistDetail } from "../services/api";
import {
  downloadPlaylistOffline,
  generatePlaylistShareCardPng,
  getOfflinePlaylistMeta,
  OfflinePlaylistMeta,
  removeOfflinePlaylist,
} from "../services/offlinePlaylist";
import { useMelodra } from "../store/useMelodraStore";
import { ModalSheet } from "../components/common/ModalSheet";
import { EmptyState, ErrorState, LoadingState } from "../components/common/StateViews";
import { TrackRow } from "../components/common/TrackRow";

export const PlaylistDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    playlists,
    savePublicPlaylist,
    duplicatePlaylist,
    updatePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    playTrack,
    showToast,
    settings,
  } = useMelodra();
  const isId = settings.language === "id";
  const { scrollY } = useScroll();
  const bannerY = useTransform(scrollY, [0, 320], [0, 72]);
  const bannerScale = useTransform(scrollY, [0, 320], [1, 1.14]);
  const bannerOpacity = useTransform(scrollY, [0, 260], [0.9, 0.25]);

  const storedPlaylist = playlists.find((p) => p.id === id);
  const customPlaylist = storedPlaylist?.isCustom ? storedPlaylist : undefined;
  const isSavedPublic = Boolean(storedPlaylist && storedPlaylist.isSaved && !storedPlaylist.isCustom);
  const isCustom = Boolean(customPlaylist);

  const [publicDetail, setPublicDetail] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(!customPlaylist);
  const [error, setError] = useState<string | null>(null);

  // Edit state (only active for custom playlists)
  const [editOpen, setEditOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  const [offlineMeta, setOfflineMeta] = useState<OfflinePlaylistMeta | null>(() =>
    id ? getOfflinePlaylistMeta(id) : null
  );
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number; title: string } | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCoverUrl, setEditCoverUrl] = useState("");
  const [editCoverColor, setEditCoverColor] = useState("#4A6B5D");
  const [editBannerUrl, setEditBannerUrl] = useState("");
  const [editBannerColor, setEditBannerColor] = useState("#4A6B5D");

  useEffect(() => {
    setOfflineMeta(id ? getOfflinePlaylistMeta(id) : null);
    if (!id) {
      setLoading(false);
      return;
    }
    // Redirect artist radio playlists cleanly to the official Artist page
    const decodedId = decodeURIComponent(id);
    if (decodedId.startsWith("artist:")) {
      navigate(`/artist/${encodeURIComponent(decodedId.replace("artist:", ""))}`, { replace: true });
      return;
    }
    if (customPlaylist) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    fetchPlaylistDetail(decodedId)
      .then(setPublicDetail)
      .catch(() => {
        // Fall back to saved local tracks if user already saved this playlist
        if (storedPlaylist && storedPlaylist.tracks.length > 0) {
          setPublicDetail({
            id: storedPlaylist.id,
            title: storedPlaylist.name,
            creator: "Melodra",
            description: storedPlaylist.description || "",
            cover: storedPlaylist.coverDataUrl || storedPlaylist.tracks[0]?.cover || "",
            trackCount: storedPlaylist.tracks.length,
            tracks: storedPlaylist.tracks,
          });
          setError(null);
        } else {
          setError(isId ? "Detail playlist belum bisa dimuat." : "Could not load playlist details.");
        }
      })
      .finally(() => setLoading(false));
  }, [id, customPlaylist, storedPlaylist, navigate, isId]);

  const openEditor = () => {
    if (!customPlaylist) return;
    setEditName(customPlaylist.name);
    setEditDesc(customPlaylist.description || "");
    setEditCoverUrl(customPlaylist.coverDataUrl || "");
    setEditCoverColor(customPlaylist.coverColor || "#4A6B5D");
    setEditBannerUrl(customPlaylist.bannerDataUrl || "");
    setEditBannerColor(customPlaylist.bannerColor || customPlaylist.coverColor || "#4A6B5D");
    setEditOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPlaylist || !editName.trim()) return;
    updatePlaylist(customPlaylist.id, {
      name: editName.trim(),
      description: editDesc.trim(),
      coverDataUrl: editCoverUrl,
      coverColor: editCoverColor,
      bannerDataUrl: editBannerUrl,
      bannerColor: editBannerColor,
    });
    setEditOpen(false);
  };

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditBannerUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditCoverUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const title = storedPlaylist ? storedPlaylist.name : publicDetail?.title || "";
  const description = storedPlaylist ? storedPlaylist.description : publicDetail?.description || "";
  const tracks = storedPlaylist ? storedPlaylist.tracks : publicDetail?.tracks || [];
  const cover = storedPlaylist
    ? storedPlaylist.coverDataUrl || storedPlaylist.coverUrl || storedPlaylist.tracks[0]?.cover || ""
    : publicDetail?.cover || "";
  const coverColor = storedPlaylist?.coverColor || "#4A6B5D";
  const creator = customPlaylist
    ? isId
      ? "Playlist kamu"
      : "Your playlist"
    : storedPlaylist?.ownerName || publicDetail?.creator || "Melodra";

  const handlePlayAll = () => {
    if (!tracks.length) return;
    void playTrack(tracks[0], tracks);
    navigate("/now-playing");
  };

  const playlistIdResolved = id || storedPlaylist?.id || publicDetail?.id || "";

  const handleShareLink = async () => {
    const shareUrl = `${window.location.origin}/playlist/${encodeURIComponent(playlistIdResolved)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text: `${title} · ${tracks.length} lagu di Melodra`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showToast(isId ? "Tautan playlist disalin" : "Playlist link copied");
      }
    } catch {
      // User cancelled share sheet.
    }
    setShareOpen(false);
  };

  const handleShareCardPng = async () => {
    if (generatingCard) return;
    setGeneratingCard(true);
    try {
      await generatePlaylistShareCardPng({
        name: title || "Playlist",
        creator,
        cover,
        coverColor,
        tracks,
      });
      showToast(isId ? "Kartu share PNG berhasil disimpan" : "Share card PNG saved");
    } finally {
      setGeneratingCard(false);
      setShareOpen(false);
    }
  };

  const handleDownloadOffline = async () => {
    if (!tracks.length || downloadingOffline || !playlistIdResolved) return;
    if (offlineMeta) {
      await removeOfflinePlaylist(playlistIdResolved);
      setOfflineMeta(null);
      showToast(isId ? "Cache offline playlist dihapus" : "Offline cache removed");
      return;
    }
    setDownloadingOffline(true);
    setDownloadProgress({ done: 0, total: tracks.length, title: tracks[0]?.title || "" });
    try {
      const meta = await downloadPlaylistOffline(
        { id: playlistIdResolved, name: title || "Playlist", tracks },
        settings.streamQuality,
        (done, total, currentTitle) => {
          setDownloadProgress({ done, total, title: currentTitle });
        }
      );
      setOfflineMeta(meta);
      showToast(
        isId
          ? `Tersedia offline (${meta.cachedAudioCount}/${meta.trackCount} audio)`
          : `Available offline (${meta.cachedAudioCount}/${meta.trackCount} audio)`
      );
    } finally {
      setDownloadingOffline(false);
      setDownloadProgress(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Kembali"
          className="w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
        >
          <ChevronLeft size={20} />
        </button>

        {isCustom && customPlaylist ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border text-xs font-semibold cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
            >
              <Pencil size={14} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(true)}
              aria-label={isId ? "Hapus playlist" : "Delete playlist"}
              className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--accent)" }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ) : (
          (publicDetail || storedPlaylist) && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  savePublicPlaylist({
                    id: id || publicDetail?.id || "",
                    title,
                    creator,
                    description,
                    cover,
                    tracks,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: isSavedPublic ? "var(--accent)" : "var(--border)",
                  backgroundColor: isSavedPublic ? "var(--accent)" : "var(--surface)",
                  color: isSavedPublic ? "var(--accent-ink)" : "var(--text-primary)",
                }}
              >
                <Bookmark size={14} fill={isSavedPublic ? "currentColor" : "none"} />
                <span>{isSavedPublic ? (isId ? "Tersimpan" : "Saved") : isId ? "Simpan" : "Save"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const copy = duplicatePlaylist({ title, description, cover, tracks });
                  navigate(`/playlist/${copy.id}`);
                }}
                aria-label={isId ? "Duplikasi ke Playlist Saya" : "Duplicate to My Playlists"}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-full border text-xs font-semibold cursor-pointer"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
              >
                <Copy size={14} />
                <span className="hidden sm:inline">{isId ? "Duplikasi" : "Duplicate"}</span>
              </button>
            </div>
          )
        )}
      </div>

      {loading ? (
        <LoadingState label={isId ? "Memuat playlist..." : "Loading playlist..."} />
      ) : error || (!customPlaylist && !publicDetail) ? (
        <ErrorState message={error || "Playlist tidak ditemukan."} />
      ) : (
        <>
          {/* Smooth Spotify-style parallax backdrop banner */}
          <div className="relative overflow-hidden rounded-3xl border px-4 py-6 sm:p-7" style={{ borderColor: "var(--border)" }}>
            <motion.div
              aria-hidden="true"
              style={{
                y: bannerY,
                scale: bannerScale,
                opacity: bannerOpacity,
                backgroundColor: customPlaylist?.bannerColor || coverColor,
              }}
              className="absolute inset-0 pointer-events-none"
            >
              {(customPlaylist?.bannerDataUrl || cover) && (
                <img
                  src={customPlaylist?.bannerDataUrl || cover}
                  alt=""
                  className={`w-full h-full object-cover ${
                    customPlaylist?.bannerDataUrl ? "opacity-90" : "blur-2xl scale-110 opacity-75"
                  }`}
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.58) 100%)",
                }}
              />
            </motion.div>

            <header className="relative z-10 flex flex-col sm:flex-row sm:items-end gap-5">
              <div
                className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl overflow-hidden border shrink-0 mx-auto sm:mx-0 flex items-center justify-center shadow-2xl"
                style={{ backgroundColor: coverColor, borderColor: "rgba(255,255,255,0.22)" }}
              >
                {cover ? (
                  <img src={cover} alt={title} className="w-full h-full object-cover" />
                ) : (
                  <ListMusic size={48} strokeWidth={1.5} style={{ color: "#F8F6F2", opacity: 0.85 }} />
                )}
              </div>
              <div className="min-w-0 flex-1 text-center sm:text-left space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
                  Playlist
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
                  {title}
                </h1>
                <p className="text-sm text-white/80">
                  {creator} · {tracks.length} {isId ? "lagu" : "tracks"}
                </p>
                {description && (
                  <p className="text-xs line-clamp-2 text-white/75">
                    {description}
                  </p>
                )}
                {tracks.length > 0 && (
                  <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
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
                      onClick={() => void handleDownloadOffline()}
                      disabled={downloadingOffline}
                      aria-label={isId ? "Unduh playlist untuk offline" : "Download playlist offline"}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full border border-white/25 bg-black/35 backdrop-blur-md text-xs font-semibold text-white cursor-pointer disabled:opacity-70"
                    >
                      {offlineMeta ? <CheckCircle2 size={15} /> : <Download size={15} />}
                      <span>
                        {downloadingOffline && downloadProgress
                          ? `${downloadProgress.done}/${downloadProgress.total}`
                          : offlineMeta
                            ? isId
                              ? "Tersedia Offline"
                              : "Offline Ready"
                            : isId
                              ? "Unduh"
                              : "Download"}
                      </span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setShareOpen(true)}
                      aria-label={isId ? "Bagikan playlist" : "Share playlist"}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full border border-white/25 bg-black/35 backdrop-blur-md text-xs font-semibold text-white cursor-pointer"
                    >
                      <Share2 size={15} />
                      <span>{isId ? "Bagikan" : "Share"}</span>
                    </motion.button>
                  </div>
                )}

                {downloadingOffline && downloadProgress && (
                  <div className="pt-2 max-w-xs mx-auto sm:mx-0 space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.round((downloadProgress.done / Math.max(1, downloadProgress.total)) * 100)}%`,
                          backgroundColor: "var(--accent)",
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-white/80 truncate">
                      {isId
                        ? `Mengunduh ${downloadProgress.done}/${downloadProgress.total} lagu...`
                        : `Downloading ${downloadProgress.done}/${downloadProgress.total} tracks...`}
                    </p>
                  </div>
                )}
              </div>
            </header>
          </div>

          {tracks.length === 0 ? (
            <EmptyState
              title={isId ? "Playlist masih kosong" : "Playlist is empty"}
              description={
                isId
                  ? "Cari lagu lalu tambahkan ke playlist ini dari menu titik tiga."
                  : "Search for music and add tracks here from the track menu."
              }
              actionLabel={isId ? "Cari lagu" : "Find music"}
              onAction={() => navigate("/search")}
            />
          ) : (
            <section className="space-y-1 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
              {tracks.map((track, idx) => (
                <div key={track.id} className="flex items-center gap-1">
                  <div className="flex-1 min-w-0">
                    <TrackRow
                      track={track}
                      index={idx}
                      queueContext={tracks}
                      onOpenNowPlaying={() => navigate("/now-playing")}
                    />
                  </div>
                  {isCustom && customPlaylist && (
                    <button
                      type="button"
                      onClick={() => removeTrackFromPlaylist(customPlaylist.id, track.id)}
                      aria-label={`Hapus ${track.title} dari playlist`}
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {/* Share Playlist Sheet (Link + IG Story PNG Card) — works for both custom & public */}
      <ModalSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={isId ? "Bagikan Playlist" : "Share Playlist"}
      >
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void handleShareLink()}
            className="w-full min-h-[48px] px-4 rounded-xl border flex items-center gap-3 text-sm font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
          >
            <Link2 size={17} />
            <span>{isId ? "Bagikan sebagai Tautan" : "Share as Link"}</span>
          </button>
          <button
            type="button"
            disabled={generatingCard}
            onClick={() => void handleShareCardPng()}
            className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold cursor-pointer disabled:opacity-65"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <ImageIcon size={17} />
            <span>
              {generatingCard
                ? isId
                  ? "Membuat Kartu PNG..."
                  : "Creating PNG Card..."
                : isId
                  ? "Buat Kartu Share PNG (IG Story)"
                  : "Create Share Card PNG (IG Story)"}
            </span>
          </button>
        </div>
      </ModalSheet>

      {/* Edit Custom Playlist Sheet */}
      {isCustom && customPlaylist && (
        <>
          <ModalSheet
            open={editOpen}
            onClose={() => setEditOpen(false)}
            title={isId ? "Edit Playlist" : "Edit Playlist"}
          >
            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Banner editor with live wide preview */}
              <div className="space-y-2">
                <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {isId ? "Banner Playlist" : "Playlist Banner"}
                </span>
                <div
                  className="relative aspect-[16/6] w-full rounded-xl overflow-hidden border"
                  style={{ backgroundColor: editBannerColor, borderColor: "var(--border)" }}
                >
                  {editBannerUrl ? (
                    <img src={editBannerUrl} alt="Banner preview" className="w-full h-full object-cover" />
                  ) : editCoverUrl ? (
                    <img src={editCoverUrl} alt="Banner preview" className="w-full h-full object-cover blur-xl scale-110 opacity-75" />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent flex items-end justify-between p-2.5 gap-2">
                    <label
                      className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer bg-black/55 text-white border-white/25"
                    >
                      <ImageIcon size={13} />
                      <span>{editBannerUrl ? (isId ? "Ganti Banner" : "Change Banner") : isId ? "Upload Banner" : "Upload Banner"}</span>
                      <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
                    </label>
                    {editBannerUrl && (
                      <button
                        type="button"
                        onClick={() => setEditBannerUrl("")}
                        className="px-2.5 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer bg-black/55 text-white border-white/25"
                      >
                        {isId ? "Hapus" : "Remove"}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {BANNER_COLOR_OPTIONS.map((hex) => (
                    <button
                      key={`banner-${hex}`}
                      type="button"
                      onClick={() => {
                        setEditBannerUrl("");
                        setEditBannerColor(hex);
                      }}
                      aria-label={`Warna banner ${hex}`}
                      className="w-6 h-6 rounded-full border-2 cursor-pointer"
                      style={{
                        backgroundColor: hex,
                        borderColor: !editBannerUrl && editBannerColor === hex ? "var(--text-primary)" : "transparent",
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1 border-t" style={{ borderColor: "var(--border)" }}>
                <div
                  className="w-20 h-20 rounded-xl overflow-hidden border shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: editCoverColor, borderColor: "var(--border)" }}
                >
                  {editCoverUrl ? (
                    <img src={editCoverUrl} alt="Cover" className="w-full h-full object-cover" />
                  ) : (
                    <ListMusic size={26} style={{ color: "#F8F6F2" }} />
                  )}
                </div>
                <div className="space-y-2.5 flex-1">
                  <label
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border text-xs font-medium cursor-pointer"
                    style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
                  >
                    <ImageIcon size={14} />
                    <span>{isId ? "Upload Cover" : "Upload Cover"}</span>
                    <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                  </label>
                  <div className="flex items-center gap-2">
                    {BANNER_COLOR_OPTIONS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          setEditCoverUrl("");
                          setEditCoverColor(hex);
                        }}
                        aria-label={`Warna ${hex}`}
                        className="w-6 h-6 rounded-full border-2 cursor-pointer"
                        style={{
                          backgroundColor: hex,
                          borderColor: !editCoverUrl && editCoverColor === hex ? "var(--text-primary)" : "transparent",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {isId ? "Nama playlist" : "Playlist name"}
                </span>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 min-h-[46px] rounded-xl border text-sm focus:border-[var(--accent)] focus:outline-none"
                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {isId ? "Deskripsi (opsional)" : "Description (optional)"}
                </span>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm focus:border-[var(--accent)] focus:outline-none"
                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" }}
                />
              </label>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
              >
                {isId ? "Simpan Perubahan" : "Save Changes"}
              </button>
            </form>
          </ModalSheet>

          <ModalSheet
            open={deleteConfirmOpen}
            onClose={() => setDeleteConfirmOpen(false)}
            title={isId ? "Hapus Playlist" : "Delete Playlist"}
          >
            <p className="text-sm mb-5" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? `Hapus "${customPlaylist.name}" secara permanen?`
                : `Permanently delete "${customPlaylist.name}"?`}
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="flex-1 min-h-[44px] rounded-lg border text-sm font-medium cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
              >
                {isId ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => {
                  deletePlaylist(customPlaylist.id);
                  setDeleteConfirmOpen(false);
                  navigate("/library", { replace: true });
                }}
                className="flex-1 min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
              >
                {isId ? "Ya, Hapus" : "Yes, Delete"}
              </button>
            </div>
          </ModalSheet>
        </>
      )}
    </motion.div>
  );
};
