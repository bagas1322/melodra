import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useMelodra } from "../../store/useMelodraStore";
import { Track } from "../../types/music";
import { ChevronLeftIcon } from "../common/Icons";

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

  const rowClass =
    "w-full text-left px-3 min-h-[42px] rounded-lg text-sm font-medium flex items-center justify-between transition-colors cursor-pointer hover:opacity-85";

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="trackmenu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={closeAll}
            className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-[2px]"
          />
          <motion.div
            key="trackmenu-popover"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            style={{
              transformOrigin: "bottom right",
              backgroundColor: "var(--glass-bg, var(--surface))",
              borderColor: "var(--border)",
              boxShadow: "0 18px 48px rgba(0, 0, 0, 0.48)",
              backdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
              WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
              paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
            }}
            className="fixed inset-x-0 bottom-0 max-h-[80dvh] rounded-t-3xl border-t border-x sm:border sm:fixed sm:inset-x-auto sm:right-6 sm:bottom-24 sm:w-64 sm:max-h-[70vh] sm:rounded-2xl z-[56] p-3 overflow-y-auto no-scrollbar melodra-glass liquid-surface"
            role="menu"
            aria-label={isId ? "Menu lagu" : "Track options"}
          >
            {/* Mobile bottom-sheet drag handle */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-current opacity-20 mx-auto mb-2.5" aria-hidden="true" />
            {subView !== "menu" && (
              <button
                type="button"
                onClick={() => setSubView("menu")}
                className="flex items-center gap-1.5 px-2 py-2 text-xs font-semibold cursor-pointer mb-1"
                style={{ color: "var(--text-secondary)" }}
              >
                <ChevronLeftIcon size={14} />
                <span>{isId ? "Kembali" : "Back"}</span>
              </button>
            )}

            {subView === "menu" && (
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => {
                    closeAll();
                    navigate("/share-lyrics");
                  }}
                >
                  <span>{isId ? "Bagikan Lirik" : "Share Lyrics"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => {
                    closeAll();
                    navigate("/poster-maker");
                  }}
                >
                  <span>{isId ? "Buat Poster" : "Make Poster"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => {
                    closeAll();
                    navigate("/ambient");
                  }}
                >
                  <span>{isId ? "Mode Ambient" : "Ambient Mode"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => void handleCopyLink()}
                >
                  <span>{isId ? "Bagikan / Salin Tautan" : "Share / Copy Link"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => setSubView("playlist")}
                >
                  <span>{isId ? "Tambah ke Playlist" : "Add to Playlist"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--accent)" }}
                  onClick={() => {
                    closeAll();
                    navigate("/listen-together");
                  }}
                >
                  <span>{isId ? "Listen Together (Dengar Bareng)" : "Listen Together"}</span>
                </button>
                <div className="my-1 border-t" style={{ borderColor: "var(--border)" }} />
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => {
                    addToQueueNext(track);
                    closeAll();
                  }}
                >
                  <span>Play Next</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => {
                    addToQueueLast(track);
                    closeAll();
                  }}
                >
                  <span>Play Last</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => {
                    closeAll();
                    navigate(`/search?q=${encodeURIComponent(track.artist)}`);
                  }}
                >
                  <span>{isId ? "Lihat Artis / Album" : "View Artist / Album"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--accent)" }}
                  onClick={() => {
                    closeAll();
                    navigate("/listen-together");
                  }}
                >
                  <span>{isId ? "Listen Together (Dengar Bareng)" : "Listen Together"}</span>
                </button>
                <div className="my-1 border-t" style={{ borderColor: "var(--border)" }} />
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => setSubView("sleep")}
                >
                  <span>Sleep Timer</span>
                  <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {sleepTimer.mode === "off"
                      ? isId
                        ? "Mati"
                        : "Off"
                      : sleepTimer.mode === "end-of-track"
                        ? isId
                          ? "Akhir lagu"
                          : "End"
                        : isId
                          ? "Aktif"
                          : "On"}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={rowClass}
                  style={{ color: "var(--text-primary)" }}
                  onClick={() => setSubView("credits")}
                >
                  <span>{isId ? "Info Kredit Lagu" : "Track Credits"}</span>
                </button>
              </div>
            )}

            {subView === "playlist" && (
              <div className="space-y-2 p-1">
                <form onSubmit={handleCreateAndAdd} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder={isId ? "Playlist baru" : "New playlist"}
                    className="flex-1 min-w-0 px-2.5 h-10 rounded-lg border text-xs"
                    style={{
                      backgroundColor: "var(--bg)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  />
                  <button
                    type="submit"
                    className="px-3 h-10 rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    {isId ? "Buat" : "Add"}
                  </button>
                </form>
                <div className="max-h-40 overflow-y-auto space-y-0.5">
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        addTrackToPlaylist(pl.id, track);
                        closeAll();
                      }}
                      className={rowClass}
                      style={{ color: "var(--text-primary)" }}
                    >
                      <span className="truncate">{pl.name}</span>
                      <span className="text-xs shrink-0" style={{ color: "var(--text-secondary)" }}>
                        {pl.tracks.length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {subView === "sleep" && (
              <div className="flex flex-col gap-0.5">
                {[
                  { label: isId ? "15 menit" : "15 minutes", value: 15 as const },
                  { label: isId ? "30 menit" : "30 minutes", value: 30 as const },
                  { label: isId ? "60 menit" : "60 minutes", value: 60 as const },
                  { label: isId ? "Akhir lagu ini" : "End of track", value: "end-of-track" as const },
                  { label: isId ? "Matikan timer" : "Turn off", value: "off" as const },
                ].map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      setSleepTimer(opt.value);
                      closeAll();
                    }}
                    className={rowClass}
                    style={{ color: "var(--text-primary)" }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {subView === "credits" && (
              <div className="space-y-2 p-1 text-xs">
                <div className="p-2.5 rounded-lg border" style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}>
                  <p style={{ color: "var(--text-secondary)" }}>{isId ? "Judul" : "Title"}</p>
                  <p className="font-medium mt-0.5" style={{ color: "var(--text-primary)" }}>{track.title}</p>
                </div>
                <div className="p-2.5 rounded-lg border" style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}>
                  <p style={{ color: "var(--text-secondary)" }}>{isId ? "Artis" : "Artist"}</p>
                  <p className="font-medium mt-0.5" style={{ color: "var(--text-primary)" }}>{track.artist}</p>
                </div>
                <div className="p-2.5 rounded-lg border" style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}>
                  <p style={{ color: "var(--text-secondary)" }}>Album</p>
                  <p className="font-medium mt-0.5" style={{ color: "var(--text-primary)" }}>{track.album || "Single"}</p>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
