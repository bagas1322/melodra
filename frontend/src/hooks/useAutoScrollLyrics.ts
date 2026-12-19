import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Bulletproof Spotify/Apple Music-style auto-scroll lyrics hook:
 * - Never wipes lineRefs on mount or track switch.
 * - Uses DOM attribute fallback ([data-lyric-active="true"]) so Back to Lyrics ALWAYS finds the active line.
 * - Tracks prevTrackIdRef so opening an already-playing track jumps straight to the active line instead of 0.
 * - Separates programmatic scroll (isAutoScrollingRef) from manual user scroll (3.5s pause).
 */
export function useAutoScrollLyrics(
  trackId: string | undefined,
  activeIndex: number,
  enabled = true
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [userScrolling, setUserScrolling] = useState(false);

  const manualTimerRef = useRef<number | null>(null);
  const autoScrollFlagTimerRef = useRef<number | null>(null);
  const isAutoScrollingRef = useRef(false);
  const userScrollingRef = useRef(false);
  const activeIndexRef = useRef(activeIndex);
  const prevTrackIdRef = useRef<string | undefined>(trackId);
  userScrollingRef.current = userScrolling;
  activeIndexRef.current = activeIndex;

  const setLineRef = useCallback((index: number, el: HTMLButtonElement | null) => {
    if (el) lineRefs.current.set(index, el);
    else lineRefs.current.delete(index);
  }, []);

  const scrollToActiveLine = useCallback(
    (behavior: ScrollBehavior = "smooth", overrideIndex?: number) => {
      const container = containerRef.current;
      if (!container) return;

      const idx = overrideIndex !== undefined ? overrideIndex : activeIndexRef.current;
      const activeEl =
        (idx >= 0 ? lineRefs.current.get(idx) : undefined) ||
        container.querySelector<HTMLButtonElement>('[data-lyric-active="true"]');

      if (!activeEl) return;

      // Exact scroll offset inside container (works regardless of offsetParent or padding)
      const containerRect = container.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      if (containerRect.height <= 0) return;

      const relativeTop = elRect.top - containerRect.top + container.scrollTop;
      const targetTop = relativeTop - containerRect.height * 0.28 + elRect.height / 2;

      isAutoScrollingRef.current = true;
      if (autoScrollFlagTimerRef.current) window.clearTimeout(autoScrollFlagTimerRef.current);
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior,
      });
      autoScrollFlagTimerRef.current = window.setTimeout(() => {
        isAutoScrollingRef.current = false;
      }, behavior === "auto" ? 120 : 650);
    },
    []
  );

  const resumeAndScroll = useCallback(
    (overrideIndex?: number) => {
      if (manualTimerRef.current) {
        window.clearTimeout(manualTimerRef.current);
        manualTimerRef.current = null;
      }
      setUserScrolling(false);
      userScrollingRef.current = false;
      // Run on next frame so any state/layout flush finishes first
      window.requestAnimationFrame(() => scrollToActiveLine("smooth", overrideIndex));
    },
    [scrollToActiveLine]
  );

  const handleUserScrollIntent = useCallback(() => {
    if (!enabled || isAutoScrollingRef.current) return;
    setUserScrolling(true);
    userScrollingRef.current = true;
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    manualTimerRef.current = window.setTimeout(() => {
      setUserScrolling(false);
      userScrollingRef.current = false;
      scrollToActiveLine("smooth");
    }, 3500);
  }, [enabled, scrollToActiveLine]);

  // Auto-follow whenever activeIndex changes OR when lyrics become visible/enabled
  useEffect(() => {
    if (!enabled || activeIndex < 0 || userScrollingRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      scrollToActiveLine("smooth", activeIndex);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeIndex, enabled, scrollToActiveLine]);

  // Only reset scroll to top when track ACTUALLY changes (never on initial mount of an already-playing track!)
  useEffect(() => {
    if (prevTrackIdRef.current === trackId) return;
    prevTrackIdRef.current = trackId;
    setUserScrolling(false);
    userScrollingRef.current = false;
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    const container = containerRef.current;
    if (container && activeIndexRef.current <= 0) {
      isAutoScrollingRef.current = true;
      container.scrollTo({ top: 0, behavior: "smooth" });
      if (autoScrollFlagTimerRef.current) window.clearTimeout(autoScrollFlagTimerRef.current);
      autoScrollFlagTimerRef.current = window.setTimeout(() => {
        isAutoScrollingRef.current = false;
      }, 450);
    }
  }, [trackId]);

  useEffect(() => {
    return () => {
      if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
      if (autoScrollFlagTimerRef.current) window.clearTimeout(autoScrollFlagTimerRef.current);
    };
  }, []);

  return {
    containerRef,
    setLineRef,
    userScrolling,
    handleUserScrollIntent,
    resumeAndScroll,
  };
}
