import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { FORMAT_DURATION } from "../../data/constants";
import { extractCoverPalette } from "../../services/colorExtractor";
import { useMelodra } from "../../store/useMelodraStore";
import { NextIcon, PauseIcon, PlayIcon, PrevIcon } from "../common/Icons";
import { EqualizerBars } from "../motion/EqualizerBars";
import { MagneticButton } from "../motion/MagneticButton";
import { AnimatedThemeBackdrop } from "./AnimatedThemeBackdrop";
import { DesktopSidebar } from "./DesktopSidebar";
import { FloatingPillNav } from "./FloatingPillNav";

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    playNext,
    playPrev,
    currentTime,
    duration,
    toast,
    settings,
  } = useMelodra();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [ambientPalette, setAmbientPalette] = useState<{ primary: string; secondary: string }>({
    primary: "#3B5B7E",
    secondary: "#C84B31",
  });

  const isNowPlaying = location.pathname.startsWith("/now-playing");
  const isImmersive =
    location.pathname.startsWith("/wrapped") ||
    location.pathname.startsWith("/share-lyrics") ||
    location.pathname.startsWith("/poster-maker") ||
    location.pathname.startsWith("/ambient") ||
    location.pathname.startsWith("/settings/");

  const isLiquid = settings.materialStyle === "liquid";
  const showDesktopSidebar = !isImmersive && !isNowPlaying;
  const showMobileChrome = !isImmersive && !isNowPlaying;
  const showDesktopMiniBar = !isImmersive && !isNowPlaying && Boolean(currentTrack);

  useEffect(() => {
    if (!isLiquid) return;
    if (!currentTrack?.cover) {
      setAmbientPalette({ primary: "#3B5B7E", secondary: "#C84B31" });
      return;
    }
    extractCoverPalette(currentTrack.cover).then((pal) =>
      setAmbientPalette({ primary: pal.primary, secondary: pal.secondary })
    );
  }, [currentTrack?.cover, isLiquid]);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className="min-h-dvh flex relative"
      style={{ backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
    >
      {/* Optional animated theme background (Clean Light, Nature Breeze, Midnight Stars, Emerald Aurora) */}
      <AnimatedThemeBackdrop
        theme={settings.animatedTheme}
        powerSaver={settings.animatedBgPowerSaver}
      />

      {/* Lightweight static gradient tint from active cover palette for Liquid Glass refraction */}
      {isLiquid && (
        <div
          className="fixed inset-0 z-0 pointer-events-none"
          aria-hidden="true"
          style={{
            background: `radial-gradient(ellipse 75% 55% at 15% 8%, ${ambientPalette.primary}22 0%, transparent 65%), radial-gradient(ellipse 65% 50% at 88% 92%, ${ambientPalette.secondary}1c 0%, transparent 65%)`,
          }}
        />
      )}

      {showDesktopSidebar && (
        <DesktopSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />
      )}

      <div
        className={`relative z-10 flex-1 min-w-0 flex flex-col transition-[padding] duration-300 ${
          showDesktopSidebar ? (sidebarCollapsed ? "lg:pl-[100px]" : "lg:pl-[282px]") : ""
        }`}
      >
        <main
          className={`flex-1 min-w-0 ${showMobileChrome ? "pb-mobile-nav" : ""}`}
          style={showMobileChrome ? { paddingTop: "env(safe-area-inset-top, 0px)" } : undefined}
        >
          {children}
        </main>
      </div>

      {/* Desktop persistent floating player bar */}
      <AnimatePresence>
      {showDesktopMiniBar && currentTrack && (
        <motion.div
          key="desktop-mini-bar"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={`hidden lg:flex fixed bottom-4 right-4 z-30 h-20 rounded-2xl px-5 items-center gap-6 liquid-glass-surface transition-[left] duration-300 ${
            sidebarCollapsed ? "left-[100px]" : "left-[282px]"
          }`}
          style={{
            willChange: "transform, opacity",
          }}
        >
          <div
            className="absolute top-0 left-3 right-3 h-[2px] rounded-full overflow-hidden"
            style={{ backgroundColor: "var(--border)" }}
          >
            <div
              className="h-full transition-all duration-150"
              style={{ width: `${progressPct}%`, backgroundColor: "var(--accent)" }}
            />
          </div>

          <button
            type="button"
            onClick={() => navigate("/now-playing")}
            className="flex items-center gap-3 min-w-0 w-72 text-left cursor-pointer"
          >
            <motion.div
              layoutId={`active-cover-${currentTrack.id}`}
              transition={{ type: "spring", stiffness: 300, damping: 28, mass: 0.9 }}
              className="w-12 h-12 rounded-md overflow-hidden shrink-0 border"
              style={{ borderColor: "var(--border)" }}
            >
              <img
                src={currentTrack.cover}
                alt={currentTrack.album || currentTrack.title}
                className="w-full h-full object-cover"
              />
            </motion.div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                <span className="truncate">{currentTrack.title}</span>
                <EqualizerBars isPlaying={isPlaying} color="var(--accent)" className="h-3" />
              </p>
              <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                {currentTrack.artist}
              </p>
            </div>
          </button>

          <div className="flex-1 flex items-center justify-center gap-4">
            <MagneticButton
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: "var(--text-primary)" }}
            >
              <PrevIcon size={18} />
            </MagneticButton>
            <MagneticButton
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda lagu" : "Putar lagu"}
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </MagneticButton>
            <MagneticButton
              type="button"
              onClick={playNext}
              aria-label="Lagu berikutnya"
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{ color: "var(--text-primary)" }}
            >
              <NextIcon size={18} />
            </MagneticButton>
          </div>

          <div className="w-72 flex items-center justify-end gap-3">
            <span className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
              {FORMAT_DURATION(currentTime)} / {FORMAT_DURATION(duration)}
            </span>
            <button
              type="button"
              onClick={() => navigate("/now-playing")}
              className="px-3 min-h-[38px] rounded-lg border text-xs font-medium cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
            >
              Now Playing
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {showMobileChrome && <FloatingPillNav />}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg border text-sm font-medium pointer-events-none melodra-glass"
            style={{
              backgroundColor: "var(--surface-raised)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
            role="status"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
