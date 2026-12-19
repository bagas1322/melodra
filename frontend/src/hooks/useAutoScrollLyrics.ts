import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Auto-scroll lirik bergaya Apple Music dengan ref terpisah untuk Desktop/Mobile:
 * - Menghitung target scroll akurat relatif terhadap scroll container (tanpa bug offsetParent).
 * - Flag isAutoScrollingRef mencegah scroll otomatis dianggap sebagai scroll manual user.
 * - Jeda 3.5 detik saat user scroll manual + tombol "Kembali ke Lirik" yang selalu akurat ke baris aktif.
 */
export function useAutoScrollLyrics(
  trackId: string | undefined,
  activeIndex: number,
  enabled = true
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [userScrolling, setUserScrolling] = useState(false);

  const manualTimerRef = useRef<number | null>(null);
  const autoScrollFlagTimerRef = useRef<number | null>(null);
  const isAutoScrollingRef = useRef(false);
  const userScrollingRef = useRef(false);
  const activeIndexRef = useRef(activeIndex);
  userScrollingRef.current = userScrolling;
  activeIndexRef.current = activeIndex;

  const setLineRef = useCallback((index: number, el: HTMLButtonElement | null) => {
    lineRefs.current[index] = el;
  }, []);

  const scrollToActiveLine = useCallback(
    (behavior: ScrollBehavior = "smooth", overrideIndex?: number) => {
      const container = containerRef.current;
      const idx = overrideIndex !== undefined ? overrideIndex : activeIndexRef.current;
      if (!container || idx < 0) return;
      const activeEl = lineRefs.current[idx];
      if (!activeEl) return;

      // Exact position inside scroll container regardless of offsetParent nesting
      const containerRect = container.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      const relativeTop = elRect.top - containerRect.top + container.scrollTop;
      const targetTop = relativeTop - container.clientHeight * 0.4 + activeEl.clientHeight / 2;

      isAutoScrollingRef.current = true;
      if (autoScrollFlagTimerRef.current) window.clearTimeout(autoScrollFlagTimerRef.current);
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior,
      });
      autoScrollFlagTimerRef.current = window.setTimeout(() => {
        isAutoScrollingRef.current = false;
      }, 650);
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
      scrollToActiveLine("smooth", overrideIndex);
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

  // Auto-track whenever activeIndex changes and user isn't manually peeking
  useEffect(() => {
    if (!enabled || activeIndex < 0 || userScrolling) return;
    scrollToActiveLine("smooth", activeIndex);
  }, [activeIndex, enabled, userScrolling, scrollToActiveLine]);

  // Reset cleanly to top when track changes
  useEffect(() => {
    lineRefs.current = [];
    setUserScrolling(false);
    userScrollingRef.current = false;
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    const container = containerRef.current;
    if (container) {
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
