import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { FORMAT_DURATION } from "../../data/constants";
import { extractCoverPalette } from "../../services/colorExtractor";
import { useMelodra } from "../../store/useMelodraStore";
import { NextIcon, PauseIcon, PlayIcon, PrevIcon } from "../common/Icons";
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

      {/* Global ambient light layer so Liquid Glass blur visibly refracts color even without a playing track */}
      {isLiquid && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div
            className="absolute -top-32 -left-28 w-[520px] h-[520px] rounded-full blur-[120px] opacity-35 transition-colors duration-1000"
            style={{ backgroundColor: ambientPalette.primary }}
          />
          <div
            className="absolute -bottom-32 -right-24 w-[480px] h-[480px] rounded-full blur-[120px] opacity-30 transition-colors duration-1000"
            style={{ backgroundColor: ambientPalette.secondary }}
          />
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full blur-[120px] opacity-20 transition-colors duration-1000"
            style={{ backgroundColor: "var(--accent)" }}
          />
        </div>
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
      {showDesktopMiniBar && currentTrack && (
        <div
          className={`hidden lg:flex fixed bottom-4 right-4 z-30 h-20 rounded-2xl border px-5 items-center gap-6 melodra-glass liquid-surface transition-[left] duration-300 ${
            sidebarCollapsed ? "left-[100px]" : "left-[282px]"
          }`}
          style={{
            backgroundColor: "var(--glass-bg, var(--surface))",
            borderColor: "var(--border)",
            backdropFilter: isLiquid ? "blur(28px) saturate(180%)" : undefined,
            WebkitBackdropFilter: isLiquid ? "blur(28px) saturate(180%)" : undefined,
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
            <motion.img
              layoutId="melodra-active-artwork"
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              src={currentTrack.cover}
              alt={currentTrack.album || currentTrack.title}
              className="w-12 h-12 rounded-md object-cover shrink-0 border"
              style={{ borderColor: "var(--border)" }}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
                {currentTrack.title}
              </p>
              <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                {currentTrack.artist}
              </p>
            </div>
          </button>

          <div className="flex-1 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              style={{ color: "var(--text-primary)" }}
            >
              <PrevIcon size={18} />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda lagu" : "Putar lagu"}
              className="w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </button>
            <button
              type="button"
              onClick={playNext}
              aria-label="Lagu berikutnya"
              className="w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              style={{ color: "var(--text-primary)" }}
            >
              <NextIcon size={18} />
            </button>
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
        </div>
      )}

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
