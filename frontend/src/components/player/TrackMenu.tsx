import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, PanInfo } from "framer-motion";
import {
  ChevronLeft,
  Clock,
  Copy,
  Disc3,
  Image as ImageIcon,
  Info,
  ListEnd,
  ListMusic,
  ListStart,
  Radio,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMelodra } from "../../store/useMelodraStore";
import { Track } from "../../types/music";

interface TrackMenuProps {
  open: boolean;
  onClose: () => void;
  track: Track;
}

export const TrackMenu: React.FC<TrackMenuProps> = ({ open, onClose, track }) => {
  const navigate = useNavigate();
  const {
    playlists,
    createPlaylist,
    addTrackToPlaylist,
    addToQueueNext,
    addToQueueLast,
    sleepTimer,
    setSleepTimer,
    showToast,
    settings,
  } = useMelodra();
  const [subView, setSubView] = useState<"menu" | "playlist" | "sleep" | "credits">("menu");
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const isId = settings.language === "id";
  const isLight =
    settings.theme === "warm-paper" ||
    settings.theme === "pure-mist" ||
    settings.theme === "matcha-paper" ||
    settings.theme === "blush-stone";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSubView("menu");
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const closeAll = () => {
    setSubView("menu");
    onClose();
  };

  const handleCopyLink = async () => {
    const shareText = `${track.title} - ${track.artist} (Melodra)`;
    try {
      if (navigator.share) {
        await navigator.share({ title: track.title, text: shareText, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(`${shareText}\n${window.location.href}`);
        showToast(isId ? "Tautan lagu disalin" : "Track link copied");
      }
    } catch {
      showToast(isId ? "Gagal menyalin tautan" : "Could not copy link");
    }
    closeAll();
  };

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const pl = createPlaylist(newPlaylistName);
    addTrackToPlaylist(pl.id, track);
    setNewPlaylistName("");
    closeAll();
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      closeAll();
    }
  };

  const sleepBadge =
    sleepTimer.mode === "off"
      ? isId
        ? "Mati"
        : "Off"
      : sleepTimer.mode === "end-of-track"
        ? isId
          ? "Akhir lagu"
          : "Track end"
        : sleepTimer.endsAt
          ? `${Math.max(1, Math.ceil((sleepTimer.endsAt - Date.now()) / 60000))}m`
          : "Aktif";

  const surfaceBg = isLight ? "rgba(252, 251, 249, 0.84)" : "rgba(24, 24, 27, 0.82)";
  const tileBg = isLight ? "rgba(0, 0, 0, 0.045)" : "rgba(255, 255, 255, 0.08)";
  const borderCol = isLight ? "rgba(255, 255, 255, 0.65)" : "rgba(255, 255, 255, 0.14)";
  const dividerCol = isLight ? "rgba(0, 0, 0, 0.07)" : "rgba(255, 255, 255, 0.09)";
  const inkPrimary = isLight ? "#141413" : "#F5F5F4";
  const inkSecondary = isLight ? "rgba(20, 20, 19, 0.62)" : "rgba(245, 245, 244, 0.62)";

  const rowClass =
    "w-full text-left px-3.5 min-h-[46px] text-sm font-medium flex items-center justify-between gap-3 cursor-pointer active:scale-[0.98] transition-transform";

  const content = (
    <AnimatePresence>
      {open && (
        <>
          {/* Full-screen soft blurred backdrop so lyrics never bleed sharply behind the sheet */}
          <motion.div
            key="trackmenu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeAll}
            className="fixed inset-0 z-[99] bg-black/38"
            style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
          />

          {/* Single unified Liquid Glass floating sheet */}
          <motion.div
            key="trackmenu-sheet"
            initial={{ y: 80, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 60, scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 24, mass: 0.85 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            role="dialog"
            aria-modal="true"
            aria-label={isId ? "Menu lagu" : "Track options"}
            className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:bottom-6 z-[100] mx-3 mb-3 sm:m-0 sm:w-[360px] max-h-[82dvh] overflow-y-auto no-scrollbar rounded-[32px] p-4"
            style={{
              backgroundColor: surfaceBg,
              backdropFilter: "blur(36px) saturate(180%)",
              WebkitBackdropFilter: "blur(36px) saturate(180%)",
              border: `1px solid ${borderCol}`,
              boxShadow: "0 -12px 44px rgba(0, 0, 0, 0.24)",
              color: inkPrimary,
              paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            {/* Drag handle */}
            <div
              className="w-10 h-1 rounded-full mx-auto mb-3 opacity-25"
              style={{ backgroundColor: inkPrimary }}
              aria-hidden="true"
            />

            {/* Mini Track Header */}
            <div className="flex items-center gap-3 pb-3 mb-3" style={{ borderBottom: `1px solid ${dividerCol}` }}>
              {subView !== "menu" ? (
                <button
                  type="button"
                  onClick={() => setSubView("menu")}
                  aria-label="Kembali"
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                  style={{ backgroundColor: tileBg, color: inkPrimary }}
                >
                  <ChevronLeft size={18} />
                </button>
              ) : (
                <img
                  src={track.cover}
                  alt={track.title}
                  className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-sm"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold truncate" style={{ color: inkPrimary }}>
                  {subView === "menu"
                    ? track.title
                    : subView === "playlist"
                      ? isId
                        ? "Tambah ke Playlist"
                        : "Add to Playlist"
                      : subView === "sleep"
                        ? "Sleep Timer"
                        : isId
                          ? "Info Kredit Lagu"
                          : "Track Credits"}
                </p>
                <p className="text-xs truncate" style={{ color: inkSecondary }}>
                  {subView === "menu" ? track.artist : track.title}
                </p>
              </div>
              <button
                type="button"
                onClick={closeAll}
                aria-label="Tutup"
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                style={{ backgroundColor: tileBg, color: inkSecondary }}
              >
                <X size={16} />
              </button>
            </div>

            {subView === "menu" && (
              <div className="space-y-3">
                {/* 2x2 Quick Actions Glass Grid (No duplicates!) */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      label: isId ? "Bagikan Lirik" : "Share Lyrics",
                      Icon: Sparkles,
                      onClick: () => {
                        closeAll();
                        navigate("/share-lyrics");
                      },
                    },
                    {
                      label: isId ? "Buat Poster" : "Poster Maker",
                      Icon: ImageIcon,
                      onClick: () => {
                        closeAll();
                        navigate("/poster-maker");
                      },
                    },
                    {
                      label: "Listen Together",
                      Icon: Radio,
                      onClick: () => {
                        closeAll();
                        navigate("/listen-together");
                      },
                    },
                    {
                      label: isId ? "Salin Tautan" : "Copy Link",
                      Icon: Copy,
                      onClick: () => void handleCopyLink(),
                    },
                  ].map(({ label, Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={onClick}
                      className="rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer active:scale-[0.97] transition-transform"
                      style={{ backgroundColor: tileBg, color: inkPrimary }}
                    >
                      <Icon size={19} strokeWidth={1.9} />
                      <span className="text-[11px] font-semibold leading-tight">{label}</span>
                    </button>
                  ))}
                </div>

                {/* Queue Group */}
                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: tileBg }}>
                  <button
                    type="button"
                    className={rowClass}
                    style={{ borderBottom: `1px solid ${dividerCol}` }}
                    onClick={() => {
                      addToQueueNext(track);
                      closeAll();
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <ListStart size={17} style={{ color: inkSecondary }} />
                      <span>Play Next</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    style={{ borderBottom: `1px solid ${dividerCol}` }}
                    onClick={() => {
                      addToQueueLast(track);
                      closeAll();
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <ListEnd size={17} style={{ color: inkSecondary }} />
                      <span>Play Last</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => setSubView("playlist")}
                  >
                    <span className="flex items-center gap-3">
                      <ListMusic size={17} style={{ color: inkSecondary }} />
                      <span>{isId ? "Tambah ke Playlist" : "Add to Playlist"}</span>
                    </span>
                  </button>
                </div>

                {/* Extras Group */}
                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: tileBg }}>
                  <button
                    type="button"
                    className={rowClass}
                    style={{ borderBottom: `1px solid ${dividerCol}` }}
                    onClick={() => {
                      closeAll();
                      navigate("/ambient");
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <Disc3 size={17} style={{ color: inkSecondary }} />
                      <span>{isId ? "Mode Ambient" : "Ambient Mode"}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    style={{ borderBottom: `1px solid ${dividerCol}` }}
                    onClick={() => {
                      closeAll();
                      navigate(
                        track.artistId
                          ? `/artist/${track.artistId}`
                          : `/search?q=${encodeURIComponent(track.artist)}`
                      );
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <User size={17} style={{ color: inkSecondary }} />
                      <span>{isId ? "Lihat Artis / Album" : "View Artist / Album"}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    style={{ borderBottom: `1px solid ${dividerCol}` }}
                    onClick={() => setSubView("sleep")}
                  >
                    <span className="flex items-center gap-3">
                      <Clock size={17} style={{ color: inkSecondary }} />
                      <span>Sleep Timer</span>
                    </span>
                    <span className="text-xs font-semibold" style={{ color: "var(--accent)" }}>
                      {sleepBadge}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => setSubView("credits")}
                  >
                    <span className="flex items-center gap-3">
                      <Info size={17} style={{ color: inkSecondary }} />
                      <span>{isId ? "Info Kredit Lagu" : "Track Credits"}</span>
                    </span>
                  </button>
                </div>
              </div>
            )}

            {subView === "playlist" && (
              <div className="space-y-2.5">
                <form onSubmit={handleCreateAndAdd} className="flex gap-2">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder={isId ? "Nama playlist baru..." : "New playlist name..."}
                    className="flex-1 px-3 min-h-[42px] rounded-xl text-xs focus:outline-none"
                    style={{ backgroundColor: tileBg, color: inkPrimary }}
                  />
                  <button
                    type="submit"
                    className="px-4 min-h-[42px] rounded-xl text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    {isId ? "Buat" : "Add"}
                  </button>
                </form>
                <div className="rounded-2xl overflow-hidden max-h-56 overflow-y-auto" style={{ backgroundColor: tileBg }}>
                  {playlists.length === 0 ? (
                    <p className="text-xs text-center py-4" style={{ color: inkSecondary }}>
                      {isId ? "Belum ada playlist." : "No playlists yet."}
                    </p>
                  ) : (
                    playlists.map((pl, idx) => (
                      <button
                        key={pl.id}
                        type="button"
                        className={rowClass}
                        style={idx < playlists.length - 1 ? { borderBottom: `1px solid ${dividerCol}` } : undefined}
                        onClick={() => {
                          addTrackToPlaylist(pl.id, track);
                          closeAll();
                        }}
                      >
                        <span className="truncate">{pl.name}</span>
                        <span className="text-xs shrink-0" style={{ color: inkSecondary }}>
                          {pl.tracks.length}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {subView === "sleep" && (
              <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: tileBg }}>
                {(
                  [
                    { val: "off", label: isId ? "Matikan Timer" : "Turn Off" },
                    { val: 15, label: isId ? "15 menit" : "15 minutes" },
                    { val: 30, label: isId ? "30 menit" : "30 minutes" },
                    { val: 60, label: isId ? "60 menit" : "60 minutes" },
                    { val: "end-of-track", label: isId ? "Akhir lagu ini" : "End of track" },
                  ] as const
                ).map((opt, idx, arr) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    className={rowClass}
                    style={idx < arr.length - 1 ? { borderBottom: `1px solid ${dividerCol}` } : undefined}
                    onClick={() => {
                      setSleepTimer(opt.val);
                      closeAll();
                    }}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}

            {subView === "credits" && (
              <div className="rounded-2xl p-4 space-y-2 text-xs" style={{ backgroundColor: tileBg }}>
                <div className="flex justify-between gap-2">
                  <span style={{ color: inkSecondary }}>{isId ? "Judul" : "Title"}</span>
                  <span className="font-semibold text-right truncate">{track.title}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: inkSecondary }}>{isId ? "Artis" : "Artist"}</span>
                  <span className="font-semibold text-right truncate">{track.artist}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: inkSecondary }}>Album</span>
                  <span className="font-semibold text-right truncate">{track.album || "-"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: inkSecondary }}>Genre</span>
                  <span className="font-semibold text-right truncate">{track.genre || "-"}</span>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
};
