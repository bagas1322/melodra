import { useCallback, useEffect, useRef, useState } from "react";

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

/**
 * Auto-scroll lirik bergaya Apple Music:
 * - Menjaga baris aktif di area fokus (~40% dari atas container).
 * - Menggunakan requestAnimationFrame (~580ms easing lembut).
 * - Menjeda otomatis 3.5 detik saat user scroll manual & menyediakan tombol "Kembali ke Lirik".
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
  const animRafRef = useRef<number | null>(null);
  const userScrollingRef = useRef(false);
  userScrollingRef.current = userScrolling;

  const setLineRef = useCallback((index: number, el: HTMLButtonElement | null) => {
    if (el) lineRefs.current.set(index, el);
    else lineRefs.current.delete(index);
  }, []);

  const animateScrollTo = useCallback((targetTop: number, durationMs = 580) => {
    const container = containerRef.current;
    if (!container) return;
    if (animRafRef.current) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }

    const startTop = container.scrollTop;
    const clampedTarget = Math.max(0, Math.min(targetTop, container.scrollHeight - container.clientHeight));
    const delta = clampedTarget - startTop;
    if (Math.abs(delta) < 2) return;

    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      container.scrollTop = startTop + delta * easeOutQuint(progress);
      if (progress < 1) {
        animRafRef.current = window.requestAnimationFrame(step);
      } else {
        animRafRef.current = null;
      }
    };
    animRafRef.current = window.requestAnimationFrame(step);
  }, []);

  const scrollToActive = useCallback(
    (force = false) => {
      if (!enabled || activeIndex < 0) return;
      if (userScrollingRef.current && !force) return;
      const container = containerRef.current;
      const el = lineRefs.current.get(activeIndex);
      if (!container || !el) return;

      const focusOffset = container.clientHeight * 0.4;
      const elTop = el.offsetTop - container.offsetTop;
      const target = elTop - focusOffset + el.clientHeight / 2;
      animateScrollTo(target, 580);
    },
    [activeIndex, animateScrollTo, enabled]
  );

  const resumeAndScroll = useCallback(() => {
    if (manualTimerRef.current) {
      window.clearTimeout(manualTimerRef.current);
      manualTimerRef.current = null;
    }
    setUserScrolling(false);
    userScrollingRef.current = false;
    scrollToActive(true);
  }, [scrollToActive]);

  const handleUserScrollIntent = useCallback(() => {
    if (!enabled) return;
    if (animRafRef.current) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    setUserScrolling(true);
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    manualTimerRef.current = window.setTimeout(() => {
      setUserScrolling(false);
      userScrollingRef.current = false;
      scrollToActive(true);
    }, 3500);
  }, [enabled, scrollToActive]);

  // Auto-follow whenever activeIndex changes
  useEffect(() => {
    if (!enabled || activeIndex < 0 || userScrollingRef.current) return;
    scrollToActive(false);
  }, [activeIndex, enabled, scrollToActive]);

  // Reset cleanly to top when track changes
  useEffect(() => {
    setUserScrolling(false);
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    if (containerRef.current) {
      animateScrollTo(0, 320);
    }
  }, [trackId, animateScrollTo]);

  useEffect(() => {
    return () => {
      if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
      if (animRafRef.current) window.cancelAnimationFrame(animRafRef.current);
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
