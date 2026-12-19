import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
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
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMelodra } from "../../store/useMelodraStore";
import { Track } from "../../types/music";

interface TrackMenuProps {
  open: boolean;
  onClose: () => void;
  track: Track;
  anchorEl?: HTMLElement | null;
}

/**
 * Compact Apple Music–style Floating Context Menu Popover (w-[262px], rounded-[22px])
 * rendered via createPortal and anchored directly to the clicked ⋯ button.
 */
export const TrackMenu: React.FC<TrackMenuProps> = ({ open, onClose, track, anchorEl }) => {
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
  const [popoverPos, setPopoverPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    transformOrigin: string;
  } | null>(null);
  const isId = settings.language === "id";
  const isLight =
    settings.theme === "warm-paper" ||
    settings.theme === "pure-mist" ||
    settings.theme === "matcha-paper" ||
    settings.theme === "blush-stone";

  useEffect(() => {
    if (!open) return;
    const computePosition = () => {
      if (!anchorEl) {
        setPopoverPos(null);
        return;
      }
      const rect = anchorEl.getBoundingClientRect();
      const menuW = 262;
      const pad = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const spaceAbove = rect.top;
      const spaceBelow = vh - rect.bottom;
      const openAbove = spaceAbove >= 280 || spaceAbove > spaceBelow;

      // Prefer aligning right edge with trigger; if it overflows left, align left edge
      let left = rect.right - menuW;
      if (left < pad) left = rect.left;
      left = Math.max(pad, Math.min(left, vw - menuW - pad));

      const alignRight = Math.abs(left + menuW - rect.right) < Math.abs(left - rect.left);
      const originX = alignRight ? "right" : "left";

      if (openAbove) {
        setPopoverPos({
          bottom: Math.max(pad, vh - rect.top + 8),
          left,
          transformOrigin: `bottom ${originX}`,
        });
      } else {
        setPopoverPos({
          top: Math.max(pad, rect.bottom + 8),
          left,
          transformOrigin: `top ${originX}`,
        });
      }
    };

    computePosition();
    window.addEventListener("resize", computePosition);
    window.addEventListener("scroll", computePosition, true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSubView("menu");
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", computePosition);
      window.removeEventListener("scroll", computePosition, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, anchorEl, onClose]);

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

  const surfaceBg = isLight ? "rgba(252, 252, 254, 0.88)" : "rgba(24, 24, 28, 0.88)";
  const tileBg = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(255, 255, 255, 0.1)";
  const borderCol = isLight ? "rgba(255, 255, 255, 0.9)" : "rgba(255, 255, 255, 0.18)";
  const dividerCol = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.1)";
  const inkPrimary = isLight ? "#141416" : "#F5F5F4";
  const inkSecondary = isLight ? "rgba(20, 20, 22, 0.62)" : "rgba(245, 245, 244, 0.65)";

  const rowClass =
    "w-full text-left px-3 py-2 text-[13.5px] font-medium flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.97] transition-transform rounded-xl hover:bg-black/5";

  const content = (
    <AnimatePresence>
      {open && (
        <>
          {/* Subtle click-outside backdrop */}
          <motion.div
            key="trackmenu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={closeAll}
            className="fixed inset-0 z-[99] bg-black/15"
            style={{ backdropFilter: "blur(2px)", WebkitBackdropFilter: "blur(2px)" }}
          />

          {/* Compact floating context popover anchored directly to the clicked ⋯ trigger */}
          <motion.div
            key="trackmenu-popover"
            initial={{ opacity: 0, scale: 0.8, y: popoverPos?.top !== undefined ? -6 : 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.86, y: popoverPos?.top !== undefined ? -4 : 4 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            role="menu"
            aria-label={isId ? "Menu lagu" : "Track options"}
            className={`fixed z-[100] w-[264px] max-h-[min(82dvh,560px)] overflow-y-auto no-scrollbar rounded-[22px] p-1.5 ${
              popoverPos ? "" : "left-1/2 -translate-x-1/2 bottom-24"
            }`}
            style={{
              ...(popoverPos
                ? {
                    top: popoverPos.top,
                    bottom: popoverPos.bottom,
                    left: popoverPos.left,
                    transformOrigin: popoverPos.transformOrigin,
                  }
                : { transformOrigin: "bottom center" }),
              backgroundColor: surfaceBg,
              backdropFilter: "blur(36px) saturate(190%)",
              WebkitBackdropFilter: "blur(36px) saturate(190%)",
              border: `1px solid ${borderCol}`,
              boxShadow:
                "inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 22px 58px rgba(0, 0, 0, 0.28), 0 4px 14px rgba(0, 0, 0, 0.1)",
              color: inkPrimary,
            }}
          >
            {subView !== "menu" && (
              <button
                type="button"
                onClick={() => setSubView("menu")}
                className="w-full flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold cursor-pointer mb-1 rounded-xl hover:bg-black/5"
                style={{ color: inkSecondary }}
              >
                <ChevronLeft size={14} />
                <span>{isId ? "Kembali" : "Back"}</span>
              </button>
            )}

            {subView === "menu" && (
              <div className="space-y-1">
                {/* Top row: 4 horizontal quick-action icon tiles */}
                <div className="grid grid-cols-4 gap-1 p-1">
                  {[
                    {
                      label: isId ? "Lirik" : "Lyrics",
                      Icon: Sparkles,
                      onClick: () => {
                        closeAll();
                        navigate("/share-lyrics");
                      },
                    },
                    {
                      label: "Poster",
                      Icon: ImageIcon,
                      onClick: () => {
                        closeAll();
                        navigate("/poster-maker");
                      },
                    },
                    {
                      label: isId ? "Bareng" : "Room",
                      Icon: Radio,
                      onClick: () => {
                        closeAll();
                        navigate("/listen-together");
                      },
                    },
                    {
                      label: isId ? "Salin" : "Copy",
                      Icon: Copy,
                      onClick: () => void handleCopyLink(),
                    },
                  ].map(({ label, Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={onClick}
                      className="rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: tileBg, color: inkPrimary }}
                    >
                      <Icon size={16} strokeWidth={1.9} />
                      <span className="text-[10px] font-semibold leading-none">{label}</span>
                    </button>
                  ))}
                </div>

                <div className="mx-2 my-1" style={{ borderTop: `1px solid ${dividerCol}` }} />

                {/* Compact vertical list */}
                <div className="flex flex-col">
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      addToQueueNext(track);
                      closeAll();
                    }}
                  >
                    <span>Play Next</span>
                    <ListStart size={16} style={{ color: inkSecondary }} />
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      addToQueueLast(track);
                      closeAll();
                    }}
                  >
                    <span>Play Last</span>
                    <ListEnd size={16} style={{ color: inkSecondary }} />
                  </button>
                  <button type="button" className={rowClass} onClick={() => setSubView("playlist")}>
                    <span>{isId ? "Tambah ke Playlist" : "Add to Playlist"}</span>
                    <ListMusic size={16} style={{ color: inkSecondary }} />
                  </button>
                </div>

                <div className="mx-2 my-1" style={{ borderTop: `1px solid ${dividerCol}` }} />

                <div className="flex flex-col">
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      closeAll();
                      navigate("/ambient");
                    }}
                  >
                    <span>{isId ? "Mode Ambient" : "Ambient Mode"}</span>
                    <Disc3 size={16} style={{ color: inkSecondary }} />
                  </button>
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      closeAll();
                      navigate(
                        track.artistId
                          ? `/artist/${track.artistId}`
                          : `/search?q=${encodeURIComponent(track.artist)}`
                      );
                    }}
                  >
                    <span>{isId ? "Lihat Artis / Album" : "Artist / Album"}</span>
                    <User size={16} style={{ color: inkSecondary }} />
                  </button>
                  <button type="button" className={rowClass} onClick={() => setSubView("sleep")}>
                    <span>Sleep Timer</span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--accent)" }}>
                      {sleepBadge}
                      <Clock size={14} style={{ color: inkSecondary }} />
                    </span>
                  </button>
                  <button type="button" className={rowClass} onClick={() => setSubView("credits")}>
                    <span>{isId ? "Info Kredit Lagu" : "Track Credits"}</span>
                    <Info size={16} style={{ color: inkSecondary }} />
                  </button>
                </div>
              </div>
            )}

            {subView === "playlist" && (
              <div className="p-1.5 space-y-2">
                <form onSubmit={handleCreateAndAdd} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder={isId ? "Playlist baru..." : "New playlist..."}
                    className="flex-1 min-w-0 px-2.5 h-9 rounded-xl text-xs focus:outline-none"
                    style={{ backgroundColor: tileBg, color: inkPrimary }}
                  />
                  <button
                    type="submit"
                    className="px-3 h-9 rounded-xl text-xs font-bold cursor-pointer shrink-0"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    {isId ? "Buat" : "Add"}
                  </button>
                </form>
                <div className="max-h-44 overflow-y-auto space-y-0.5">
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      className={rowClass}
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
                  ))}
                </div>
              </div>
            )}

            {subView === "sleep" && (
              <div className="flex flex-col">
                {(
                  [
                    { val: "off", label: isId ? "Matikan Timer" : "Turn Off" },
                    { val: 15, label: isId ? "15 menit" : "15 minutes" },
                    { val: 30, label: isId ? "30 menit" : "30 minutes" },
                    { val: 60, label: isId ? "60 menit" : "60 minutes" },
                    { val: "end-of-track", label: isId ? "Akhir lagu ini" : "End of track" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    className={rowClass}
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
              <div className="p-2.5 space-y-1.5 text-xs">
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
