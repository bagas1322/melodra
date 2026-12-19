import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Radio } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useT } from "../../i18n/translations";
import { useMelodra } from "../../store/useMelodraStore";
import { HomeIcon, LibraryIcon, PauseIcon, PlayIcon, SearchIcon } from "../common/Icons";

const NAV_ITEMS = [
  { path: "/home", key: "navHome", Icon: HomeIcon },
  { path: "/search", key: "navSearch", Icon: SearchIcon },
  { path: "/library", key: "navLibrary", Icon: LibraryIcon },
  { path: "/listen-together", key: "navListen", Icon: Radio },
] as const;

export const FloatingPillNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentTrack, isPlaying, togglePlay, settings, currentTime, duration } = useMelodra();
  const t = useT(settings.language);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [lensPct, setLensPct] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const isLandscapeMobile = () =>
      window.matchMedia("(orientation: landscape) and (max-width: 1023px)").matches;
    const onScroll = () => {
      // Never collapse Navbar / jump MiniPlayer when scrolling in mobile landscape
      if (isLandscapeMobile()) {
        setCollapsed(false);
        return;
      }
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
    const onResize = () => {
      if (isLandscapeMobile()) setCollapsed(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const matchNavPath = (path: string) =>
    path === "/listen-together"
      ? location.pathname.startsWith("/listen-together") || location.pathname.startsWith("/room/")
      : location.pathname.startsWith(path);

  const activeItem = NAV_ITEMS.find((item) => matchNavPath(item.path)) || NAV_ITEMS[0];
  const activeIdx = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => matchNavPath(item.path))
  );
  const ActiveIcon = activeItem.Icon;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const tabCount = NAV_ITEMS.length;
  const visualIdx = dragging && hoverIdx !== null ? hoverIdx : activeIdx;
  const lensLeftPct =
    dragging && lensPct !== null
      ? Math.max(0, Math.min(100 - 100 / tabCount, lensPct - 50 / tabCount))
      : (activeIdx * 100) / tabCount;

  const updatePointerLens = (clientX: number) => {
    const el = navRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const innerPad = 8;
    const usableW = Math.max(1, rect.width - innerPad * 2);
    const relX = Math.max(0, Math.min(usableW, clientX - rect.left - innerPad));
    const pct = (relX / usableW) * 100;
    const idx = Math.max(0, Math.min(tabCount - 1, Math.floor((relX / usableW) * tabCount)));
    setLensPct(pct);
    setHoverIdx(idx);
  };

  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    setDragging(true);
    updatePointerLens(e.clientX);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable.
    }
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    updatePointerLens(e.clientX);
  };

  const handleNavPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    const targetIdx = hoverIdx !== null ? hoverIdx : activeIdx;
    setDragging(false);
    setLensPct(null);
    setHoverIdx(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore.
    }
    const dest = NAV_ITEMS[targetIdx];
    if (dest && dest.path !== location.pathname) {
      navigate(dest.path);
    }
  };

  return (
    <div
      className="mobile-pill-dock fixed left-0 right-0 z-40 px-4 lg:hidden pointer-events-none"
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
              className="landscape-miniplayer relative overflow-hidden h-14 rounded-2xl border pl-2 pr-2 flex items-center gap-2.5 melodra-glass liquid-surface"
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
              ref={navRef}
              key="expanded-pill"
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              aria-label="Navigasi utama"
              onPointerDown={handleNavPointerDown}
              onPointerMove={handleNavPointerMove}
              onPointerUp={handleNavPointerEnd}
              onPointerCancel={handleNavPointerEnd}
              className="relative w-full h-16 rounded-full border p-2 flex items-center justify-between melodra-glass liquid-surface touch-none select-none"
              style={{
                backgroundColor: "var(--glass-bg, var(--surface))",
                borderColor: "var(--border)",
                boxShadow: "0 12px 30px rgba(0, 0, 0, 0.22)",
                backdropFilter: settings.materialStyle === "liquid" ? "blur(36px) saturate(200%)" : undefined,
                WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(36px) saturate(200%)" : undefined,
              }}
            >
              {/* Draggable Apple Liquid Glass Lens */}
              <motion.span
                aria-hidden="true"
                animate={{
                  scale: dragging ? 1.09 : 1,
                }}
                transition={
                  dragging
                    ? { type: "tween", duration: 0.05, ease: "linear" }
                    : { type: "spring", stiffness: 380, damping: 26, mass: 0.8 }
                }
                className={`pointer-events-none absolute top-2 bottom-2 rounded-full ${
                  dragging ? "liquid-lens-active active-glass-pill" : "active-glass-pill"
                }`}
                style={{
                  width: `calc((100% - 16px) / ${tabCount})`,
                  left: `calc(8px + ((100% - 16px) * ${lensLeftPct / 100}))`,
                  transition: dragging ? "left 30ms linear" : "left 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />

              {NAV_ITEMS.map(({ path, key, Icon }, idx) => {
                const isActive = idx === visualIdx;
                return (
                  <button
                    key={path}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(path);
                    }}
                    aria-current={idx === activeIdx ? "page" : undefined}
                    className="relative z-10 flex-1 min-w-[60px] h-12 rounded-full flex flex-col items-center justify-center gap-1 px-2 py-1.5 cursor-pointer transition-colors"
                    style={{
                      color: isActive
                        ? "var(--pill-active-ink, var(--accent-ink))"
                        : "var(--pill-inactive-ink, var(--text-secondary))",
                    }}
                  >
                    <Icon size={20} />
                    <span className="text-[11px] font-medium leading-none truncate max-w-full">
                      {key === "navListen"
                        ? settings.language === "id"
                          ? "Ruang"
                          : "Room"
                        : t[key]}
                    </span>
                  </button>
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
