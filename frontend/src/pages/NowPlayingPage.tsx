import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Columns2, Disc3, Shirt, Square, Volume2, VolumeX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { FORMAT_DURATION } from "../data/constants";
import { useAutoScrollLyrics } from "../hooks/useAutoScrollLyrics";
import { fetchVideoStream } from "../services/api";
import { audioEngine } from "../services/audioEngine";
import { youtubeIframeEngine } from "../services/youtubeIframeEngine";
import { useMelodra } from "../store/useMelodraStore";
import {
  DEFAULT_VISUAL_LOOKAHEAD_SEC,
  findActiveLineBinary,
  getLyricOffset,
  setLyricOffset,
} from "../utils/lyricOffset";
import { DesktopPlayerLayout } from "../types/music";
import {
  ChevronDownIcon,
  HeartIcon,
  MoreIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
} from "../components/common/Icons";
import { EmptyState, LoadingState } from "../components/common/StateViews";
import { CurtainReveal } from "../components/motion/CurtainReveal";
import { MagneticButton } from "../components/motion/MagneticButton";
import { FlagshipClassicPlayer } from "../components/player/FlagshipClassicPlayer";
import { IPodRetroPlayer } from "../components/player/IPodRetroPlayer";
import { QueueDrawer } from "../components/player/QueueDrawer";
import { RadialPosterView } from "../components/player/RadialPosterView";
import { StyleCarouselPicker } from "../components/player/StyleCarouselPicker";
import { TrackMenu } from "../components/player/TrackMenu";
import { VinylCD } from "../components/player/VinylCD";

type MediaMode = "cover" | "lyrics" | "video";

export const NowPlayingPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeEngine,
    currentTrack,
    isPlaying,
    isLoadingStream,
    streamError,
    currentTime,
    duration,
    shuffle,
    repeat,
    lyrics,
    isLoadingLyrics,
    settings,
    updateSettings,
    togglePlay,
    seek,
    playTrack,
    playNext,
    playPrev,
    toggleShuffle,
    cycleRepeat,
    isLiked,
    toggleLike,
  } = useMelodra();

  const isId = settings.language === "id";
  const [mediaMode, setMediaMode] = useState<MediaMode>(settings.defaultMediaView);
  const [queueOpen, setQueueOpen] = useState(false);
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const lyricPressTimerRef = useRef<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [volume, setVolume] = useState<number>(() =>
    typeof audioEngine.element.volume === "number" ? audioEngine.element.volume : 1
  );
  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    setVolume(clamped);
    try {
      audioEngine.element.volume = clamped;
      audioEngine.element.muted = clamped === 0;
    } catch {
      // ignore
    }
  };
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(orientation: landscape)").matches : false
  );
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape)");
    const onChange = (e: MediaQueryListEvent) => setIsLandscape(e.matches);
    setIsLandscape(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const desktopLayout = settings.desktopPlayerLayout;
  const mobileStyle = settings.mobilePlayerStyle;
  const landscapePref = settings.mobileLandscapeLayout;

  useEffect(() => {
    setMediaMode(settings.defaultMediaView);
    setVideoUrl(null);
    setVideoError(null);
  }, [currentTrack?.id, settings.defaultMediaView]);

  useEffect(() => {
    if (mediaMode !== "video" || !currentTrack || videoUrl) return;
    setVideoLoading(true);
    setVideoError(null);
    fetchVideoStream(currentTrack)
      .then((res) => setVideoUrl(res.url))
      .catch(() =>
        setVideoError(
          isId
            ? "Video visual belum tersedia untuk lagu ini."
            : "Visual video is not available for this track."
        )
      )
      .finally(() => setVideoLoading(false));
  }, [mediaMode, currentTrack?.id, videoUrl, isId]);

  // Keep muted <video> strictly synced with main <audio> play/pause state.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || mediaMode !== "video") return;
    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isPlaying, mediaMode, videoUrl]);

  // Close desktop Now Playing quickly with Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") navigate(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  // Per-track manual LRC offset persisted in localStorage + zero-lag rAF binary search sync
  const [lyricOffset, setLyricOffsetState] = useState<number>(() =>
    getLyricOffset(currentTrack?.id)
  );
  const lyricOffsetRef = useRef<number>(lyricOffset);
  lyricOffsetRef.current = lyricOffset;

  const [activeLyricIndex, setActiveLyricIndex] = useState<number>(0);
  const activeLyricIndexRef = useRef<number>(0);
  activeLyricIndexRef.current = activeLyricIndex;

  // Reset offset & active line cleanly when switching tracks
  useEffect(() => {
    const saved = getLyricOffset(currentTrack?.id);
    setLyricOffsetState(saved);
    lyricOffsetRef.current = saved;
    const initialIdx =
      lyrics?.synced && lyrics.lines.length > 0
        ? findActiveLineBinary(
            lyrics.lines,
            (Number(currentTime) || 0) + saved + DEFAULT_VISUAL_LOOKAHEAD_SEC
          )
        : -1;
    setActiveLyricIndex(initialIdx);
    activeLyricIndexRef.current = initialIdx;
  }, [currentTrack?.id, lyrics?.synced]);

  const adjustLyricOffset = (delta: number | "reset") => {
    const next = delta === "reset" ? 0 : lyricOffset + delta;
    const saved = setLyricOffset(currentTrack?.id, next);
    setLyricOffsetState(saved);
    lyricOffsetRef.current = saved;
    if (lyrics?.synced && lyrics.lines.length > 0) {
      const live =
        activeEngine === "iframe"
          ? youtubeIframeEngine.getCurrentTime()
          : audioEngine.element.currentTime;
      const eff = (Number.isFinite(live) ? live : currentTime) + saved + DEFAULT_VISUAL_LOOKAHEAD_SEC;
      const idx = findActiveLineBinary(lyrics.lines, eff);
      if (idx !== activeLyricIndexRef.current) {
        activeLyricIndexRef.current = idx;
        setActiveLyricIndex(idx);
      }
    }
  };

  // Immediate sync on seek / pause / resume
  useEffect(() => {
    if (!lyrics?.synced || lyrics.lines.length === 0) {
      if (activeLyricIndexRef.current !== -1) {
        activeLyricIndexRef.current = -1;
        setActiveLyricIndex(-1);
      }
      return;
    }
    const eff = (Number(currentTime) || 0) + lyricOffsetRef.current + DEFAULT_VISUAL_LOOKAHEAD_SEC;
    const idx = findActiveLineBinary(lyrics.lines, eff);
    if (idx !== activeLyricIndexRef.current) {
      activeLyricIndexRef.current = idx;
      setActiveLyricIndex(idx);
    }
  }, [currentTime, lyrics]);

  // 60fps requestAnimationFrame loop: triggers React setState ONLY when activeLineIndex changes!
  useEffect(() => {
    if (!isPlaying || !lyrics?.synced || lyrics.lines.length === 0) return;
    let raf = 0;
    const lines = lyrics.lines;

    const tick = () => {
      const live =
        activeEngine === "iframe"
          ? youtubeIframeEngine.getCurrentTime()
          : audioEngine.element.currentTime;
      if (Number.isFinite(live) && live >= 0) {
        const eff = live + lyricOffsetRef.current + DEFAULT_VISUAL_LOOKAHEAD_SEC;
        const idx = findActiveLineBinary(lines, eff);
        if (idx !== activeLyricIndexRef.current) {
          activeLyricIndexRef.current = idx;
          setActiveLyricIndex(idx);
        }
        // Directly update --line-progress CSS variable on active DOM node (zero React re-render)
        const node = activeLyricRef.current;
        if (node && idx >= 0 && idx < lines.length) {
          const start = Number(lines[idx].time) || 0;
          const end =
            idx + 1 < lines.length
              ? Number(lines[idx + 1].time) || start + 4
              : duration > start
                ? duration
                : start + 4.5;
          const rawProg = Math.max(0, Math.min(1, (eff - start) / Math.max(0.25, end - start)));
          node.style.setProperty("--line-progress", rawProg.toFixed(4));
        }
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [activeEngine, duration, isPlaying, lyrics]);

  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktopViewport(e.matches);
    setIsDesktopViewport(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const {
    containerRef: desktopLyricsRef,
    setLineRef: setDesktopLineRef,
    userScrolling: isDesktopUserScrolling,
    handleUserScrollIntent: handleDesktopScrollIntent,
    resumeAndScroll: resumeDesktopLyrics,
  } = useAutoScrollLyrics(
    currentTrack?.id,
    activeLyricIndex,
    Boolean(lyrics?.synced) && isDesktopViewport
  );

  const {
    containerRef: mobileLyricsRef,
    setLineRef: setMobileLineRef,
    userScrolling: isMobileUserScrolling,
    handleUserScrollIntent: handleMobileScrollIntent,
    resumeAndScroll: resumeMobileLyrics,
  } = useAutoScrollLyrics(
    currentTrack?.id,
    activeLyricIndex,
    Boolean(lyrics?.synced) &&
      !isDesktopViewport &&
      ((isLandscape && landscapePref !== "cover") || (!isLandscape && mediaMode === "lyrics"))
  );

  if (!currentTrack) {
    return (
      <div className="min-h-[80dvh] w-full flex flex-col px-6 py-8 max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => navigate("/home")}
          className="w-11 h-11 rounded-full border flex items-center justify-center mb-8 cursor-pointer"
          style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
          aria-label="Kembali"
        >
          <ChevronDownIcon size={20} />
        </button>
        <EmptyState
          title={isId ? "Belum ada lagu diputar" : "Nothing playing yet"}
          description={
            isId
              ? "Pilih lagu dari Beranda atau Cari untuk membuka pemutar penuh."
              : "Pick a track from Home or Search to open the full player."
          }
          actionLabel={isId ? "Buka Beranda" : "Go to Home"}
          onAction={() => navigate("/home")}
        />
      </div>
    );
  }

  const liked = isLiked(currentTrack.id);
  const activeLyricText =
    activeLyricIndex >= 0 ? lyrics?.lines[activeLyricIndex]?.text || "" : lyrics?.lines[0]?.text || "";

  const renderMutedVideo = () => {
    if (videoLoading) {
      return <LoadingState label={isId ? "Memuat video visual..." : "Loading visual video..."} />;
    }
    if (videoError) {
      return (
        <div className="text-center space-y-2 max-w-xs px-4">
          <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
            {videoError}
          </p>
          <button
            type="button"
            onClick={() => setMediaMode("cover")}
            className="px-4 min-h-[38px] rounded-full border text-xs font-medium cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
          >
            {isId ? "Kembali ke Cover" : "Back to Cover"}
          </button>
        </div>
      );
    }
    if (!videoUrl) return null;
    return (
      <div
        className="w-full max-w-2xl max-h-full aspect-video rounded-2xl overflow-hidden border bg-black"
        style={{ borderColor: "var(--border)" }}
      >
        <video
          ref={videoRef}
          src={videoUrl}
          muted
          loop
          playsInline
          autoPlay={isPlaying}
          className="w-full h-full object-cover"
        />
      </div>
    );
  };

  const renderLyricsList = (compact = false, scope: "desktop" | "mobile" = "desktop") => {
    if (isLoadingLyrics) {
      return <LoadingState label={isId ? "Mengambil lirik..." : "Loading lyrics..."} />;
    }
    if (!lyrics || lyrics.lines.length === 0) {
      return (
        <div className="py-16 flex flex-col items-center justify-center text-center gap-2">
          <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
            {isId ? "Lirik tidak ditemukan untuk lagu ini" : "Lyrics not found for this track"}
          </p>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Pencocokan ketat LRCLIB menolak lirik yang tidak sesuai judul, artis, atau durasi."
              : "Strict LRCLIB matching rejected lyrics that did not match title, artist, or duration."}
          </p>
        </div>
      );
    }
    const isPeeking = scope === "desktop" ? isDesktopUserScrolling : isMobileUserScrolling;

    return (
      <div
        className={
          compact
            ? "space-y-3.5 pt-[8vh] pb-[20vh]"
            : "space-y-6 pt-[12vh] pb-[30vh] lg:pt-[18vh] lg:pb-[36vh]"
        }
      >
        {/* Subtle per-track lyric sync offset control (-0.5s / +0.5s / Reset) */}
        {lyrics.synced && !compact && (
          <div className="flex items-center justify-start gap-1.5 pb-1 opacity-75 hover:opacity-100 transition-opacity">
            <span
              className="text-[10px] font-semibold uppercase tracking-wider mr-1"
              style={{ color: scope === "desktop" ? "rgba(255,255,255,0.72)" : "var(--text-secondary)" }}
            >
              {isId ? "Sinkron" : "Sync"}
            </span>
            <button
              type="button"
              onClick={() => adjustLyricOffset(-0.5)}
              className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border cursor-pointer"
              style={{
                borderColor: scope === "desktop" ? "rgba(255,255,255,0.28)" : "var(--border)",
                color: scope === "desktop" ? "#FFFFFF" : "var(--text-primary)",
              }}
            >
              -0.5s
            </button>
            <span
              className="px-1.5 text-[10px] font-mono font-bold tabular-nums"
              style={{ color: scope === "desktop" ? "#FFFFFF" : "var(--text-primary)" }}
            >
              {lyricOffset > 0 ? `+${lyricOffset.toFixed(1)}s` : `${lyricOffset.toFixed(1)}s`}
            </span>
            <button
              type="button"
              onClick={() => adjustLyricOffset(0.5)}
              className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border cursor-pointer"
              style={{
                borderColor: scope === "desktop" ? "rgba(255,255,255,0.28)" : "var(--border)",
                color: scope === "desktop" ? "#FFFFFF" : "var(--text-primary)",
              }}
            >
              +0.5s
            </button>
            {lyricOffset !== 0 && (
              <button
                type="button"
                onClick={() => adjustLyricOffset("reset")}
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer underline"
                style={{ color: scope === "desktop" ? "rgba(255,255,255,0.8)" : "var(--text-secondary)" }}
              >
                Reset
              </button>
            )}
          </div>
        )}
        {lyrics.lines.map((line, idx) => {
          const isActive = lyrics.synced && idx === activeLyricIndex;
          const distance = lyrics.synced ? Math.abs(idx - activeLyricIndex) : 0;
          const forceWhiteLyrics = scope === "desktop";
          const isLightSurface =
            !forceWhiteLyrics &&
            (settings.theme === "warm-paper" ||
              settings.theme === "pure-mist" ||
              settings.theme === "matcha-paper" ||
              settings.theme === "blush-stone");
          const fillActiveColor = isLightSurface ? "#111110" : "#FFFFFF";
          const fillDimColor = isLightSurface ? "rgba(17,17,16,0.32)" : "rgba(255,255,255,0.34)";

          const nextLineTime =
            lyrics.synced && idx + 1 < lyrics.lines.length
              ? lyrics.lines[idx + 1].time
              : duration > 0
                ? Math.min(duration, line.time + 5.5)
                : line.time + 4.8;
          // Exact timestamp delta (zero artificial multiplier or offset)
          const lineDur = Math.max(0.25, nextLineTime - line.time);
          const liveNow =
            activeEngine === "iframe"
              ? youtubeIframeEngine.getCurrentTime()
              : audioEngine.element.currentTime;
          const elapsedInLine = Math.max(
            0,
            Math.min(
              lineDur,
              (Number.isFinite(liveNow) ? liveNow : currentTime) +
                lyricOffset +
                DEFAULT_VISUAL_LOOKAHEAD_SEC -
                line.time
            )
          );
          const isInstrumentalGap =
            lyrics.synced &&
            isActive &&
            nextLineTime - line.time > 5 &&
            elapsedInLine / lineDur > 0.62;

          const baseOpacity = !lyrics.synced
            ? 0.88
            : distance === 0
              ? 1
              : distance === 1
                ? 0.48
                : distance === 2
                  ? 0.3
                  : 0.16;
          const baseBlurPx = !lyrics.synced
            ? 0
            : distance === 0
              ? 0
              : distance === 1
                ? 1
                : distance === 2
                  ? 2.2
                  : 3.5;
          const scaleVal =
            distance === 0 ? 1.03 : distance === 1 ? 1 : distance === 2 ? 0.99 : 0.98;

          const opacityVal = !isActive && isPeeking ? 0.85 : baseOpacity;
          const blurPx = !isActive && isPeeking ? 0 : baseBlurPx;

          return (
            <div key={`${idx}-${line.time}`} className="w-full">
              <button
                data-lyric-active={isActive ? "true" : "false"}
                ref={(node) => {
                  if (scope === "desktop") setDesktopLineRef(idx, node);
                  else setMobileLineRef(idx, node);
                  if (isActive) activeLyricRef.current = node;
                }}
                type="button"
                onClick={() => {
                  if (lyrics.synced) {
                    seek(line.time);
                    if (scope === "desktop") resumeDesktopLyrics(idx);
                    else resumeMobileLyrics(idx);
                  }
                }}
                onDoubleClick={() => {
                  if (line.text?.trim()) {
                    navigate(`/share-lyrics?line=${encodeURIComponent(line.text.trim())}`);
                  }
                }}
                onTouchStart={() => {
                  if (!line.text?.trim()) return;
                  if (lyricPressTimerRef.current) window.clearTimeout(lyricPressTimerRef.current);
                  lyricPressTimerRef.current = window.setTimeout(() => {
                    navigate(`/share-lyrics?line=${encodeURIComponent(line.text.trim())}`);
                  }, 520);
                }}
                onTouchEnd={() => {
                  if (lyricPressTimerRef.current) {
                    window.clearTimeout(lyricPressTimerRef.current);
                    lyricPressTimerRef.current = null;
                  }
                }}
                onTouchMove={() => {
                  if (lyricPressTimerRef.current) {
                    window.clearTimeout(lyricPressTimerRef.current);
                    lyricPressTimerRef.current = null;
                  }
                }}
                className={`lyric-line-item block w-full text-left font-bold leading-[1.25] tracking-tight origin-left cursor-pointer ${
                  compact
                    ? isActive
                      ? "lyric-fill-active text-lg sm:text-xl my-1"
                      : "text-base sm:text-lg"
                    : isActive
                      ? "lyric-fill-active text-2xl sm:text-3xl lg:text-4xl my-2"
                      : "text-2xl sm:text-3xl lg:text-[2.1rem]"
                }`}
                style={
                  isActive
                    ? ({
                        fontFamily: "'DM Sans', system-ui, sans-serif",
                        ["--lyric-active" as string]: fillActiveColor,
                        ["--lyric-inactive" as string]: fillDimColor,
                        animationDuration: `${lineDur}s`,
                        animationDelay: `-${elapsedInLine}s`,
                        animationPlayState: isPlaying ? "running" : "paused",
                        opacity: 1,
                        filter: isLightSurface ? "none" : undefined,
                      } as React.CSSProperties)
                    : {
                        fontFamily: "'DM Sans', system-ui, sans-serif",
                        color: isLightSurface ? "#111110" : "#FFFFFF",
                        opacity: opacityVal,
                        filter: blurPx > 0 ? `blur(${blurPx}px)` : "blur(0px)",
                        transform: `translate3d(0,0,0) scale(${scaleVal})`,
                        transition:
                          "opacity 190ms cubic-bezier(0.2, 0, 0, 1), filter 200ms cubic-bezier(0.2, 0, 0, 1), transform 200ms cubic-bezier(0.2, 0, 0, 1)",
                      }
                }
              >
                {line.text || "..."}
              </button>
              {isInstrumentalGap && (
                <div
                  className="flex items-center gap-2 pt-4 pb-1 pl-0.5"
                  aria-label={isId ? "Jeda instrumental" : "Instrumental break"}
                >
                  {[0, 0.2, 0.4].map((delay, dotIdx) => (
                    <span
                      key={dotIdx}
                      className="lyric-inst-dot w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: isLightSurface
                          ? "rgba(17,17,16,0.72)"
                          : "rgba(255,255,255,0.88)",
                        animationDelay: `${delay}s`,
                        animationPlayState: isPlaying ? "running" : "paused",
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderPlayButton = (sizeClass = "w-16 h-16") => (
    <MagneticButton
      type="button"
      strength={6}
      onClick={togglePlay}
      aria-label={isPlaying ? "Jeda lagu" : "Putar lagu"}
      className={`relative ${sizeClass} rounded-full flex items-center justify-center cursor-pointer`}
      style={{
        backgroundColor: "var(--accent)",
        color: "var(--accent-ink)",
        boxShadow:
          "inset 0 1.5px 1px rgba(255,255,255,0.28), 0 10px 26px -4px rgba(0,0,0,0.22), 0 3px 8px rgba(0,0,0,0.12)",
      }}
    >
      {isLoadingStream && (
        <span
          className="absolute inset-0 rounded-full border-2 animate-spin pointer-events-none"
          style={{ borderColor: "transparent", borderTopColor: "var(--accent-ink)" }}
        />
      )}
      {isPlaying ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
    </MagneticButton>
  );

  const renderTransport = (primaryText: string, secondaryText: string) => (
    <div className="space-y-3">
      {streamError && (
        <div
          className="px-3.5 py-2.5 rounded-lg border text-xs leading-relaxed flex items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--accent)",
            color: "var(--text-primary)",
          }}
          role="alert"
        >
          <span className="flex-1">{streamError}</span>
          {currentTrack && (
            <button
              type="button"
              onClick={() => void playTrack(currentTrack)}
              className="shrink-0 px-3 min-h-[30px] rounded-full text-[11px] font-semibold cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isId ? "Coba Lagi" : "Retry"}
            </button>
          )}
        </div>
      )}

      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={Math.max(duration, 1)}
          step={0.5}
          value={Math.min(currentTime, Math.max(duration, 1))}
          onChange={(e) => seek(Number(e.target.value))}
          className="melodra-range"
          aria-label="Posisi lagu"
        />
        <div className="flex items-center justify-between text-xs tabular-nums" style={{ color: secondaryText }}>
          <span>{FORMAT_DURATION(currentTime)}</span>
          <span>{isLoadingStream ? (isId ? "Buffering..." : "Buffering...") : FORMAT_DURATION(duration)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={toggleShuffle}
          aria-label="Acak antrean"
          aria-pressed={shuffle}
          className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
          style={{ color: shuffle ? "var(--accent)" : secondaryText }}
        >
          <ShuffleIcon size={20} />
        </motion.button>

        <MagneticButton
          type="button"
          onClick={playPrev}
          aria-label="Lagu sebelumnya"
          className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"
          style={{ color: primaryText }}
        >
          <PrevIcon size={24} />
        </MagneticButton>

        {renderPlayButton()}

        <MagneticButton
          type="button"
          onClick={playNext}
          aria-label="Lagu berikutnya"
          className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"
          style={{ color: primaryText }}
        >
          <NextIcon size={24} />
        </MagneticButton>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={cycleRepeat}
          aria-label={`Ulang: ${repeat}`}
          className="relative w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
          style={{ color: repeat !== "off" ? "var(--accent)" : secondaryText }}
        >
          <RepeatIcon size={20} />
          {repeat === "one" && <span className="absolute -bottom-0.5 text-[10px] font-bold">1</span>}
        </motion.button>
      </div>
    </div>
  );

  const isCoverModeMobile = false;
  const mobilePrimary = "var(--text-primary)";
  const mobileSecondary = "var(--text-secondary)";
  const mobileZoneBg = "var(--bg)";

  const desktopLayoutOptions: { id: DesktopPlayerLayout; label: string; Icon: typeof Square }[] = [
    { id: "centered", label: isId ? "Tengah" : "Center", Icon: Square },
    { id: "split", label: "Split", Icon: Columns2 },
    { id: "vinyl", label: "CD / Vinyl", Icon: Disc3 },
  ];

  return (
    <>
      {/* Desktop / Window Full-Screen Immersive Layout (>= 1024px, sidebar hidden) */}
      <motion.div
        key="now-playing-desktop"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        style={{ willChange: "transform, opacity" }}
        className="hidden lg:flex relative overflow-hidden flex-col min-h-dvh px-8 xl:px-14 py-6 w-full"
      >
        {/* Static soft ambient cover backdrop (zero moving/rotating GPU animation) */}
        {currentTrack.cover && (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-neutral-900" aria-hidden="true">
            <img
              src={currentTrack.cover}
              alt=""
              className="w-full h-full object-cover scale-125 blur-[72px] saturate-[140%] opacity-80"
            />
            <div className="absolute inset-0 bg-black/32" />
          </div>
        )}
        <header className="relative z-10 flex items-center justify-between gap-4 pb-6 shrink-0 max-w-6xl mx-auto w-full">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Kembali"
              className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center cursor-pointer text-white hover:bg-white/22 transition-colors"
            >
              <ChevronDownIcon size={18} />
            </button>
            <span className="text-xs font-semibold uppercase tracking-widest text-white/80">
              {isId ? "Sedang Diputar" : "Now Playing"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Desktop-only layout switcher (calm, thin translucent glass matching active cover) */}
            <div className="inline-flex p-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20">
              {desktopLayoutOptions.map(({ id, label, Icon }) => {
                const active = desktopLayout === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateSettings({ desktopPlayerLayout: id })}
                    className="relative z-10 inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-full text-xs font-medium cursor-pointer"
                    style={{ color: active ? "#111110" : "rgba(255,255,255,0.88)" }}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-layout-switcher"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-white/90"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <Icon size={13} />
                      <span>{label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => navigate("/share-lyrics")}
              className="px-3.5 min-h-[38px] rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-semibold cursor-pointer text-white hover:bg-white/22 transition-colors"
            >
              {isId ? "Bagikan Lirik" : "Share Lyrics"}
            </button>

            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center cursor-pointer text-white hover:bg-white/22 transition-colors"
              aria-label={isId ? "Buka antrean" : "Open queue"}
            >
              <QueueIcon size={17} />
            </button>
          </div>
        </header>

        {desktopLayout === "centered" ? (
          <div
            key="desktop-mode-centered"
            className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-xl mx-auto w-full gap-6 py-2"
          >
            <div className="w-full max-w-[360px] aspect-square flex items-center justify-center">
              {mediaMode === "video" ? (
                renderMutedVideo()
              ) : mediaMode === "lyrics" ? (
                <div className="relative w-full h-full">
                  <div
                    ref={desktopLyricsRef}
                    onWheel={handleDesktopScrollIntent}
                    onTouchMove={handleDesktopScrollIntent}
                    className="relative w-full h-full overflow-y-auto no-scrollbar px-2"
                    style={{
                      background: "transparent",
                      maskImage: "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)",
                      WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)",
                    }}
                  >
                    {renderLyricsList(true, "desktop")}
                  </div>
                  <AnimatePresence>
                    {isDesktopUserScrolling && lyrics?.synced && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        onClick={() => resumeDesktopLyrics()}
                        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full text-xs font-bold shadow-lg cursor-pointer"
                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                      >
                        ↓ {isId ? "Kembali ke Lirik" : "Back to Lyrics"}
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <motion.div
                  layoutId={`active-cover-${currentTrack.id}`}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.45}
                  whileDrag={{ scale: 0.96, rotate: 2 }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -85) playNext();
                    else if (info.offset.x > 85) playPrev();
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 28, mass: 0.9 }}
                  className="w-full h-full rounded-2xl overflow-hidden shadow-2xl border border-white/15 cursor-grab active:cursor-grabbing"
                >
                  <img
                    src={currentTrack.cover}
                    alt={currentTrack.album || currentTrack.title}
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </motion.div>
              )}
            </div>

            <div className="w-full space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <CurtainReveal key={`dt-title-${currentTrack.id}`} immediate>
                    <h1 className="font-display text-3xl font-bold truncate text-white">
                      {currentTrack.title}
                    </h1>
                  </CurtainReveal>
                  <p className="text-base truncate mt-0.5 text-white/75">
                    {currentTrack.artist}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 relative shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleLike(currentTrack)}
                    className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ color: liked ? "var(--accent)" : "#FFFFFF" }}
                  >
                    <HeartIcon size={22} filled={liked} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setMenuAnchorEl(e.currentTarget);
                      setMenuOpen((o) => !o);
                    }}
                    className="w-11 h-11 rounded-full border border-white/25 bg-white/10 flex items-center justify-center cursor-pointer text-white"
                  >
                    <MoreIcon size={20} />
                  </button>
                  <TrackMenu
                    open={menuOpen}
                    onClose={() => setMenuOpen(false)}
                    track={currentTrack}
                    anchorEl={menuAnchorEl}
                  />
                </div>
              </div>

              {renderTransport("#FFFFFF", "rgba(255,255,255,0.72)")}
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex-1 grid grid-cols-12 gap-8 xl:gap-14 items-center min-h-0 max-w-6xl mx-auto w-full">
            {/* Left Column (~42%): Centered rounded cover, title/artist, transport, mini volume slider */}
            <div className="col-span-5 flex flex-col items-center justify-center gap-5">
              {mediaMode === "video" ? (
                renderMutedVideo()
              ) : desktopLayout === "vinyl" ? (
                <VinylCD cover={currentTrack.cover} title={currentTrack.title} isPlaying={isPlaying} />
              ) : (
                <div className="w-full max-w-[360px] aspect-square rounded-xl overflow-hidden shadow-2xl">
                  <img
                    src={currentTrack.cover}
                    alt={currentTrack.album || currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="w-full max-w-[360px] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 text-center">
                    <h1 className="font-display text-2xl font-bold truncate text-white">
                      {currentTrack.title}
                    </h1>
                    <p className="text-sm font-medium truncate mt-0.5 text-white/75">
                      {currentTrack.artist}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 relative shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleLike(currentTrack)}
                      className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ color: liked ? "var(--accent)" : "#FFFFFF" }}
                    >
                      <HeartIcon size={19} filled={liked} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        setMenuAnchorEl(e.currentTarget);
                        setMenuOpen((o) => !o);
                      }}
                      className="w-9 h-9 rounded-full border border-white/25 flex items-center justify-center cursor-pointer text-white bg-white/10"
                    >
                      <MoreIcon size={17} />
                    </button>
                    <TrackMenu
                      open={menuOpen}
                      onClose={() => setMenuOpen(false)}
                      track={currentTrack}
                      anchorEl={menuAnchorEl}
                    />
                  </div>
                </div>
                {renderTransport("#FFFFFF", "rgba(255,255,255,0.72)")}

                {/* Minimalist desktop volume slider */}
                <div className="flex items-center gap-2.5 px-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleVolumeChange(volume === 0 ? 1 : 0)}
                    aria-label={volume === 0 ? "Unmute" : "Mute"}
                    className="text-white/75 hover:text-white cursor-pointer shrink-0"
                  >
                    {volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    aria-label="Volume"
                    className="flex-1 h-1 appearance-none rounded-full cursor-pointer"
                    style={{
                      background: `linear-gradient(90deg, #FFFFFF ${Math.round(volume * 100)}%, rgba(255,255,255,0.25) ${Math.round(volume * 100)}%)`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Right Column (~58%): Seamless transparent Liner-style lyrics */}
            <div className="relative col-span-7 h-[74dvh]">
              <div
                ref={desktopLyricsRef}
                onWheel={handleDesktopScrollIntent}
                onTouchMove={handleDesktopScrollIntent}
                className="relative w-full h-full overflow-y-auto overscroll-contain no-scrollbar px-4 lg:px-10 py-0"
                style={{
                  background: "transparent",
                  maskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
                  WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
                }}
              >
                {renderLyricsList(false, "desktop")}
              </div>

              <AnimatePresence>
                {isDesktopUserScrolling && lyrics?.synced && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    onClick={() => resumeDesktopLyrics()}
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full text-xs font-bold shadow-lg cursor-pointer"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    ↓ {isId ? "Kembali ke Lirik" : "Back to Lyrics"}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Desktop bottom media mode switcher (hidden in Split Desktop where lyrics are already side-by-side) */}
        {desktopLayout === "centered" && (
        <div className="relative z-10 flex justify-center pt-5 shrink-0">
          <div
            className="inline-flex p-1 rounded-full border border-white/30 bg-white/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_10px_28px_rgba(0,0,0,0.2)]"
            style={{ backdropFilter: "blur(28px) saturate(190%)", WebkitBackdropFilter: "blur(28px) saturate(190%)" }}
          >
            {(
              [
                { id: "cover", label: "Cover" },
                { id: "lyrics", label: isId ? "Lirik" : "Lyrics" },
                { id: "video", label: "Video" },
              ] as const
            ).map((mode) => {
              const active = mediaMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setMediaMode(mode.id)}
                  className="liquid-glass-interactive relative px-4 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer"
                  style={{ color: active ? "#111110" : "rgba(255,255,255,0.85)" }}
                >
                  {active && (
                    <motion.span
                      layoutId="now-playing-desktop-mode"
                      transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.75 }}
                      className="absolute inset-0 rounded-full bg-white/92 shadow-[inset_0_1.5px_2px_rgba(255,255,255,1),0_4px_12px_rgba(0,0,0,0.18)]"
                    />
                  )}
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </motion.div>

      {/* Mobile dim backdrop */}
      <motion.div
        key="now-playing-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="lg:hidden fixed inset-0 z-49 bg-black/60 pointer-events-none"
      />

      {/* Mobile Full Screen Layout (< 1024px) with expand-scale, fade & swipe down */}
      <motion.div
        key="now-playing-mobile"
        initial={{ y: "12%", scale: 0.94, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: "12%", scale: 0.94, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30, mass: 0.85 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.35 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 120 || info.velocity.y > 600) {
            navigate(-1);
          }
        }}
        className="lg:hidden fixed inset-0 z-50 h-[100dvh] w-full flex flex-col overflow-hidden"
        style={{ backgroundColor: "var(--bg)", willChange: "transform, opacity" }}
      >
        {isLandscape ? (
          /* Mobile Landscape 2-column mode */
          <div
            className="flex-1 min-h-0 grid grid-cols-12 gap-4 px-5 py-3"
            style={{
              paddingLeft: "calc(1.25rem + env(safe-area-inset-left, 0px))",
              paddingRight: "calc(1.25rem + env(safe-area-inset-right, 0px))",
              paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))",
              paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            {landscapePref !== "lyrics" && (
              <div
                className={`${
                  landscapePref === "cover" ? "col-span-12" : "col-span-5"
                } flex items-center justify-center min-h-0`}
              >
                {mobileStyle === "vinyl" ? (
                  <div className="w-full max-w-[260px]">
                    <VinylCD cover={currentTrack.cover} title={currentTrack.title} isPlaying={isPlaying} />
                  </div>
                ) : (
                  <div
                    className="h-full max-h-[80dvh] aspect-square rounded-2xl overflow-hidden border"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <img src={currentTrack.cover} alt={currentTrack.title} className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            )}

            {landscapePref !== "cover" && (
              <div
                className={`${
                  landscapePref === "lyrics" ? "col-span-12" : "col-span-7"
                } flex flex-col justify-between min-h-0 gap-2`}
              >
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <h1 className="font-display text-lg font-bold truncate" style={{ color: "var(--text-primary)" }}>
                      {currentTrack.title}
                    </h1>
                    <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                      {currentTrack.artist}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleLike(currentTrack)}
                      className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ color: liked ? "var(--accent)" : "var(--text-primary)" }}
                    >
                      <HeartIcon size={18} filled={liked} />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(-1)}
                      aria-label="Tutup"
                      className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
                      style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
                    >
                      <ChevronDownIcon size={18} />
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 min-h-0">
                  <div
                    ref={mobileLyricsRef}
                    onWheel={handleMobileScrollIntent}
                    onTouchMove={handleMobileScrollIntent}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="w-full h-full overflow-y-auto overscroll-contain no-scrollbar pr-2 py-0"
                    style={{
                      background: "transparent",
                      maskImage:
                        "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
                      WebkitMaskImage:
                        "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
                    }}
                  >
                    {renderLyricsList(true, "mobile")}
                  </div>

                  <AnimatePresence>
                    {isMobileUserScrolling && lyrics?.synced && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        onClick={() => resumeMobileLyrics()}
                        className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full text-[11px] font-bold shadow-lg cursor-pointer"
                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                      >
                        ↓ {isId ? "Kembali ke Lirik" : "Back to Lyrics"}
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>

                <div className="shrink-0">{renderTransport("var(--text-primary)", "var(--text-secondary)")}</div>
              </div>
            )}
          </div>
        ) : (
        <>
        {/* Header zone (floats cleanly over full-bleed cover in classic & radial modes) */}
        <header
          className={`shrink-0 flex items-center justify-between gap-2 px-4 pb-2 ${
            mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
              ? "absolute inset-x-0 top-0 z-30 bg-transparent"
              : "relative z-20"
          }`}
          style={{
            backgroundColor:
              mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                ? "transparent"
                : mobileZoneBg,
            paddingTop: "calc(0.8rem + env(safe-area-inset-top, 0px))",
          }}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => navigate(-1)}
            aria-label={isId ? "Tutup pemutar" : "Close player"}
            className="liquid-glass-interactive w-11 h-11 rounded-full flex items-center justify-center cursor-pointer border"
            style={{
              borderColor:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "rgba(255,255,255,0.22)"
                  : "var(--border)",
              backgroundColor:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "rgba(0,0,0,0.42)"
                  : "var(--surface)",
              color:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "#F2EFE9"
                  : mobilePrimary,
            }}
          >
            <ChevronDownIcon size={20} />
          </motion.button>

          <span
            className="text-[11px] font-semibold uppercase tracking-widest px-3 py-1 rounded-full backdrop-blur-md"
            style={{
              color:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "#F2EFE9"
                  : mobileSecondary,
              backgroundColor:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "rgba(0,0,0,0.34)"
                  : "transparent",
              textShadow:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "0 1px 6px rgba(0,0,0,0.6)"
                  : "none",
            }}
          >
            {isId ? "Sedang Diputar" : "Now Playing"}
          </span>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setStylePickerOpen((v) => !v)}
            aria-label={isId ? "Pilih gaya player" : "Choose player style"}
            aria-expanded={stylePickerOpen}
            className="liquid-glass-interactive w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              borderColor:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "rgba(255,255,255,0.22)"
                  : "var(--border)",
              backgroundColor:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "rgba(0,0,0,0.42)"
                  : "var(--surface)",
              color:
                mediaMode === "cover" && (mobileStyle === "classic" || mobileStyle === "radial")
                  ? "#F2EFE9"
                  : mobilePrimary,
            }}
          >
            <Shirt size={18} />
          </motion.button>
        </header>

        {/* Middle zone: strict flex clipping */}
        <main className="flex-1 min-h-0 w-full relative overflow-hidden z-10">
          <AnimatePresence mode="wait" initial={false}>
            {mediaMode === "cover" && mobileStyle === "radial" && (
              <motion.div
                key="mob-radial"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="w-full h-full flex flex-col"
              >
                <RadialPosterView
                  track={currentTrack}
                  isPlaying={isPlaying}
                  isLiked={liked}
                  activeLyric={activeLyricText || currentTrack.title}
                  onTogglePlay={togglePlay}
                  onPrev={playPrev}
                  onNext={playNext}
                  onToggleLike={() => toggleLike(currentTrack)}
                  onDoubleTapLyric={(txt) =>
                    navigate(`/share-lyrics?line=${encodeURIComponent(txt)}`)
                  }
                />
              </motion.div>
            )}
            {mediaMode === "cover" && mobileStyle === "flagship" && (
              <motion.div
                key="mob-flagship"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.22 }}
                className="w-full h-full flex items-center justify-center"
              >
                <FlagshipClassicPlayer
                  track={currentTrack}
                  isPlaying={isPlaying}
                  activeLyric={activeLyricText}
                />
              </motion.div>
            )}

            {mediaMode === "cover" && mobileStyle === "ipod" && (
              <motion.div
                key="mob-ipod"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24 }}
                className="w-full h-full flex items-center justify-center"
              >
                <IPodRetroPlayer
                  track={currentTrack}
                  isPlaying={isPlaying}
                  isLiked={liked}
                  currentTime={currentTime}
                  duration={duration}
                  onTogglePlay={togglePlay}
                  onPrev={playPrev}
                  onNext={playNext}
                  onSeek={seek}
                  onToggleLike={() => toggleLike(currentTrack)}
                  onOpenLyrics={() => setMediaMode("lyrics")}
                />
              </motion.div>
            )}

            {mediaMode === "cover" && mobileStyle === "vinyl" && (
              <motion.div
                key="mob-vinyl"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full h-full flex items-center justify-center px-6 py-4"
              >
                <VinylCD cover={currentTrack.cover} title={currentTrack.title} isPlaying={isPlaying} />
              </motion.div>
            )}

            {mediaMode === "cover" && mobileStyle === "canvas" && (
              <motion.div
                key="mob-canvas"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full h-full flex flex-col justify-between overflow-hidden"
              >
                <div className="relative flex-1 min-h-0 flex items-center justify-center px-4 pt-2">
                  {currentTrack.cover && (
                    <motion.img
                      layoutId="melodra-active-artwork"
                      src={currentTrack.cover}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover rounded-2xl"
                    />
                  )}
                  <div
                    className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
                    style={{
                      background: "linear-gradient(180deg, transparent 0%, var(--bg) 100%)",
                    }}
                  />
                </div>
                {activeLyricText && (
                  <div className="px-6 pb-2 pt-1 shrink-0">
                    <p
                      className="font-display text-lg font-bold leading-snug line-clamp-2"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {activeLyricText}
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {mediaMode === "cover" && mobileStyle === "classic" && (
              <motion.div
                key="mob-soft-fade-cover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24 }}
                className="w-full h-full relative overflow-hidden"
              >
                {currentTrack.cover && (
                  <motion.img
                    layoutId="melodra-active-artwork"
                    src={currentTrack.cover}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover object-top"
                  />
                )}
                {/* Smooth top scrim for header legibility + bottom soft fade straight into var(--bg) */}
                <div
                  className="absolute inset-x-0 top-0 h-28 pointer-events-none"
                  style={{
                    background: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, transparent 100%)",
                  }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
                  style={{
                    background: "linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--bg) 60%, transparent) 55%, var(--bg) 100%)",
                  }}
                />
              </motion.div>
            )}

            {mediaMode === "lyrics" && (
              <motion.div
                key="mob-lyrics"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
                className="relative h-full w-full"
              >
                <div
                  ref={mobileLyricsRef}
                  onWheel={handleMobileScrollIntent}
                  onTouchMove={handleMobileScrollIntent}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="relative h-full w-full overflow-y-auto overscroll-contain no-scrollbar px-6 py-0"
                  style={{
                    background: "transparent",
                    maskImage: "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)",
                    WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)",
                  }}
                >
                  {renderLyricsList(false, "mobile")}
                </div>

                <AnimatePresence>
                  {isMobileUserScrolling && lyrics?.synced && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      onClick={() => resumeMobileLyrics()}
                      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full text-xs font-bold shadow-lg cursor-pointer"
                      style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                    >
                      ↓ {isId ? "Kembali ke Lirik" : "Back to Lyrics"}
                    </motion.button>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {mediaMode === "video" && (
              <motion.div
                key="mob-video"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="w-full h-full flex items-center justify-center px-4 py-4"
              >
                {renderMutedVideo()}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Bottom control zone */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.08, ease: "easeOut" }}
          className="shrink-0 relative z-20 px-5 pt-2.5"
          style={{
            backgroundColor: mobileZoneBg,
            paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
            willChange: "transform, opacity",
          }}
        >
          <div className="max-w-xl mx-auto w-full space-y-3">
            {!(mediaMode === "cover" && (mobileStyle === "radial" || mobileStyle === "ipod")) && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h1 className="font-display text-2xl font-bold truncate" style={{ color: mobilePrimary }}>
                      {currentTrack.title}
                    </h1>
                    <p className="text-sm truncate mt-0.5" style={{ color: mobileSecondary }}>
                      {currentTrack.artist}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 relative">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      onClick={() => toggleLike(currentTrack)}
                      className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ color: liked ? "var(--accent)" : mobilePrimary }}
                    >
                      <HeartIcon size={22} filled={liked} />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={(e) => {
                        setMenuAnchorEl(e.currentTarget);
                        setMenuOpen((o) => !o);
                      }}
                      className="liquid-glass-pill w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ color: mobilePrimary }}
                    >
                      <span className="relative z-10"><MoreIcon size={20} /></span>
                    </motion.button>
                    <TrackMenu
                      open={menuOpen}
                      onClose={() => setMenuOpen(false)}
                      track={currentTrack}
                      anchorEl={menuAnchorEl}
                    />
                  </div>
                </div>

                {renderTransport(mobilePrimary, mobileSecondary)}
              </>
            )}

            <div className="flex items-center justify-between gap-2 pt-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => navigate("/share-lyrics")}
                className="liquid-glass-pill px-3.5 min-h-[38px] rounded-full text-[11px] font-semibold cursor-pointer shrink-0"
                style={{ color: mobilePrimary }}
              >
                <span className="relative z-10">{isId ? "Lirik" : "Share"}</span>
              </motion.button>

              <div
                className="liquid-glass-pill inline-flex p-1 rounded-full"
                role="tablist"
              >
                {(
                  [
                    { id: "cover", label: "Cover" },
                    { id: "lyrics", label: isId ? "Lirik" : "Lyrics" },
                    { id: "video", label: "Video" },
                  ] as const
                ).map((mode) => {
                  const active = mediaMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMediaMode(mode.id)}
                      className="relative z-10 px-3.5 min-h-[32px] rounded-full text-xs font-semibold cursor-pointer"
                      style={{ color: active ? "#FFFFFF" : "rgba(23,24,26,0.7)" }}
                    >
                      {active && (
                        <motion.span
                          layoutId="now-playing-mobile-mode"
                          transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.75 }}
                          className="absolute inset-0 rounded-full bg-neutral-900/90 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.28),0_4px_12px_rgba(0,0,0,0.18)]"
                        />
                      )}
                      <span className="relative z-10">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setQueueOpen(true)}
                aria-label={isId ? "Buka antrean" : "Open queue"}
                className="liquid-glass-pill w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
                style={{ color: mobilePrimary }}
              >
                <span className="relative z-10"><QueueIcon size={17} /></span>
              </motion.button>
            </div>
          </div>
        </motion.div>
        </>
        )}
      </motion.div>

      <QueueDrawer open={queueOpen} onClose={() => setQueueOpen(false)} />
      <StyleCarouselPicker
        open={stylePickerOpen}
        onClose={() => setStylePickerOpen(false)}
        value={mobileStyle}
        onSelect={(nextStyle) => updateSettings({ mobilePlayerStyle: nextStyle })}
        track={currentTrack}
        isId={isId}
      />
    </>
  );
};
