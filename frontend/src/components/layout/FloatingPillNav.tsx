import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { useMelodra } from "../../store/useMelodraStore";
import { HomeIcon, LibraryIcon, PauseIcon, PlayIcon, ProfileIcon, SearchIcon } from "../common/Icons";

const NAV_ITEMS = [
  { path: "/home", labelId: "Beranda", labelEn: "Home", Icon: HomeIcon },
  { path: "/search", labelId: "Cari", labelEn: "Search", Icon: SearchIcon },
  { path: "/library", labelId: "Pustaka", labelEn: "Library", Icon: LibraryIcon },
  { path: "/profile", labelId: "Profil", labelEn: "Profile", Icon: ProfileIcon },
];

export const FloatingPillNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentTrack, isPlaying, togglePlay, settings, currentTime, duration } = useMelodra();
  const [collapsed, setCollapsed] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      if (y < 48) {
        setCollapsed(false);
      } else if (delta > 10) {
        setCollapsed(true);
      } else if (delta < -10) {
        setCollapsed(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const activeItem =
    NAV_ITEMS.find((item) => location.pathname.startsWith(item.path)) || NAV_ITEMS[0];
  const ActiveIcon = activeItem.Icon;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className="fixed left-0 right-0 z-40 px-4 lg:hidden pointer-events-none"
      style={{ bottom: "calc(0.85rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="max-w-md mx-auto flex flex-col gap-2 pointer-events-auto">
        {/* Stacked floating miniplayer when the pill navbar is expanded */}
        <AnimatePresence initial={false}>
          {!collapsed && currentTrack && (
            <motion.div
              key="stacked-miniplayer"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              className="relative overflow-hidden h-14 rounded-2xl border pl-2 pr-2 flex items-center gap-2.5 melodra-glass liquid-surface"
              style={{
                backgroundColor: "var(--glass-bg, var(--surface))",
                borderColor: "var(--border)",
                boxShadow: "0 10px 24px rgba(0, 0, 0, 0.32)",
                backdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
                WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
              }}
            >
              <div
                className="absolute bottom-0 left-0 h-[2px]"
                style={{ width: `${progressPct}%`, backgroundColor: "var(--accent)" }}
              />
              <button
                type="button"
                onClick={() => navigate("/now-playing")}
                className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                aria-label={`Buka ${currentTrack.title}`}
              >
                <motion.img
                  layoutId="melodra-active-artwork"
                  src={currentTrack.cover}
                  alt={currentTrack.album || currentTrack.title}
                  className="w-10 h-10 rounded-lg object-cover shrink-0 border"
                  style={{ borderColor: "var(--border)" }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                    {currentTrack.title}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                    {currentTrack.artist}
                  </p>
                </div>
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={togglePlay}
                aria-label={isPlaying ? "Jeda lagu" : "Putar lagu"}
                className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
              >
                {isPlaying ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pill navbar (full 4 items when expanded, round trigger + docked miniplayer when collapsed) */}
        <AnimatePresence mode="wait" initial={false}>
          {!collapsed ? (
            <motion.nav
              key="expanded-pill"
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              aria-label="Navigasi utama"
              className="w-full h-16 rounded-full border px-2 flex items-center justify-between melodra-glass liquid-surface"
              style={{
                backgroundColor: "var(--glass-bg, var(--surface))",
                borderColor: "var(--border)",
                boxShadow: "0 10px 26px rgba(0, 0, 0, 0.32)",
                backdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
                WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
              }}
            >
              {NAV_ITEMS.map(({ path, labelId, labelEn, Icon }) => {
                const isActive = location.pathname.startsWith(path);
                return (
                  <motion.button
                    key={path}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => navigate(path)}
                    aria-current={isActive ? "page" : undefined}
                    className="relative flex-1 min-w-[44px] h-12 rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    style={{
                      color: isActive ? "var(--pill-active-ink, var(--accent-ink))" : "var(--pill-inactive-ink, var(--text-secondary))",
                    }}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.85 }}
                        className="absolute inset-0 rounded-full active-glass-pill"
                      />
                    )}
                    <span className="relative z-10 flex flex-col items-center gap-0.5">
                      <Icon size={18} />
                      <span className="text-[11px] font-medium leading-none">
                        {settings.language === "id" ? labelId : labelEn}
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </motion.nav>
          ) : (
            <motion.div
              key="collapsed-dock"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="w-full flex items-center gap-2.5"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setCollapsed(false)}
                aria-label={settings.language === "id" ? "Buka menu navigasi" : "Expand navigation menu"}
                className="w-14 h-14 shrink-0 rounded-full border flex items-center justify-center cursor-pointer melodra-glass liquid-surface"
                style={{
                  backgroundColor: "var(--glass-bg, var(--surface))",
                  borderColor: "var(--border)",
                  color: "var(--pill-active-ink, var(--accent))",
                  boxShadow: "0 10px 26px rgba(0, 0, 0, 0.32)",
                  backdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
                  WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
                }}
              >
                <ActiveIcon size={21} />
              </motion.button>

              <motion.div
                initial={{ opacity: 0, x: 18, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="relative overflow-hidden flex-1 min-w-0 h-14 rounded-full border pl-2 pr-2 flex items-center gap-2.5 melodra-glass liquid-surface"
                style={{
                  backgroundColor: "var(--glass-bg, var(--surface))",
                  borderColor: "var(--border)",
                  boxShadow: "0 10px 26px rgba(0, 0, 0, 0.32)",
                  backdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
                  WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(28px) saturate(180%)" : undefined,
                }}
              >
                {currentTrack ? (
                  <>
                    <div
                      className="absolute bottom-0 left-0 h-[2px]"
                      style={{ width: `${progressPct}%`, backgroundColor: "var(--accent)" }}
                    />
                    <button
                      type="button"
                      onClick={() => navigate("/now-playing")}
                      className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                      aria-label={`Buka ${currentTrack.title}`}
                    >
                      <img
                        src={currentTrack.cover}
                        alt={currentTrack.album || currentTrack.title}
                        className="w-10 h-10 rounded-full object-cover shrink-0 border"
                        style={{ borderColor: "var(--border)" }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                          {currentTrack.title}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                          {currentTrack.artist}
                        </p>
                      </div>
                    </button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={togglePlay}
                      aria-label={isPlaying ? "Jeda lagu" : "Putar lagu"}
                      className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                    >
                      {isPlaying ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
                    </motion.button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate("/search")}
                    className="flex-1 px-3 text-left text-xs font-medium cursor-pointer min-h-[44px] flex items-center"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {settings.language === "id" ? "Pilih lagu untuk mulai memutar" : "Pick a track to start playing"}
                  </button>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
