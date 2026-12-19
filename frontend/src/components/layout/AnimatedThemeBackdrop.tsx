import React, { useEffect, useRef } from "react";
import { AnimatedThemeId } from "../../types/music";

interface AnimatedThemeBackdropProps {
  theme: AnimatedThemeId | undefined;
  powerSaver?: boolean;
}

/**
 * Latar animasi hidup berbasis HTML5 <canvas> (60fps GPU-friendly) yang
 * menghormati prefers-reduced-motion dan mode Hemat Daya.
 */
export const AnimatedThemeBackdrop: React.FC<AnimatedThemeBackdropProps> = ({
  theme,
  powerSaver = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!theme || theme === "none") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = !powerSaver && !prefersReduced;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Pre-seed particles once per theme change
    const stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.7 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 1.2,
    }));
    let meteor: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextMeteorAt = performance.now() + 3500;

    const leaves = Array.from({ length: 24 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 4 + Math.random() * 6,
      vy: 0.45 + Math.random() * 0.75,
      swayAmp: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI,
      color: Math.random() > 0.45 ? "rgba(107,159,120,0.52)" : "rgba(155,196,163,0.45)",
    }));

    const drops = Array.from({ length: 85 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 12 + Math.random() * 20,
      vy: 7 + Math.random() * 6,
    }));
    const ripples: { x: number; y: number; r: number; alpha: number }[] = [];

    const orbs = Array.from({ length: 4 }, (_, i) => ({
      baseX: w * (0.2 + i * 0.22),
      baseY: h * (0.25 + (i % 2) * 0.45),
      r: 180 + i * 40,
      phase: i * 1.7,
    }));

    let t = 0;
    let raf = 0;

    const renderFrame = (now: number) => {
      t += animate ? 0.012 : 0;

      if (theme === "midnight-stars") {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#050914");
        g.addColorStop(0.55, "#0B1326");
        g.addColorStop(1, "#070A12");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        for (const s of stars) {
          const alpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * s.speed * 2 + s.phase));
          ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        if (animate && !meteor && now > nextMeteorAt) {
          meteor = {
            x: Math.random() * w * 0.7,
            y: Math.random() * h * 0.3,
            vx: 9 + Math.random() * 4,
            vy: 5 + Math.random() * 3,
            life: 1,
          };
          nextMeteorAt = now + 5000 + Math.random() * 6000;
        }
        if (meteor) {
          const grad = ctx.createLinearGradient(
            meteor.x,
            meteor.y,
            meteor.x - meteor.vx * 10,
            meteor.y - meteor.vy * 10
          );
          grad.addColorStop(0, `rgba(255,255,255,${meteor.life})`);
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(meteor.x, meteor.y);
          ctx.lineTo(meteor.x - meteor.vx * 10, meteor.y - meteor.vy * 10);
          ctx.stroke();
          meteor.x += meteor.vx;
          meteor.y += meteor.vy;
          meteor.life -= 0.025;
          if (meteor.life <= 0) meteor = null;
        }
      } else if (theme === "nature-breeze") {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#EEF6EE");
        g.addColorStop(0.5, "#DFEEE0");
        g.addColorStop(1, "#F1F6EE");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        for (const lf of leaves) {
          if (animate) {
            lf.y += lf.vy;
            lf.x += Math.sin(t * 2 + lf.phase) * lf.swayAmp;
            lf.rot += 0.015;
            if (lf.y > h + 20) {
              lf.y = -20;
              lf.x = Math.random() * w;
            }
          }
          ctx.save();
          ctx.translate(lf.x, lf.y);
          ctx.rotate(lf.rot);
          ctx.fillStyle = lf.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, lf.r, lf.r * 0.46, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (theme === "emerald-aurora") {
        ctx.fillStyle = "#061511";
        ctx.fillRect(0, 0, w, h);

        for (let b = 0; b < 3; b++) {
          ctx.beginPath();
          const baseY = h * (0.28 + b * 0.16);
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 28) {
            const y =
              baseY +
              Math.sin(x * 0.0045 + t * (1.2 + b * 0.35) + b * 2) * 58 +
              Math.cos(x * 0.009 - t * 0.8) * 28;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          const ag = ctx.createLinearGradient(0, baseY - 80, 0, baseY + 260);
          ag.addColorStop(0, b === 0 ? "rgba(16,185,129,0.28)" : b === 1 ? "rgba(45,212,191,0.22)" : "rgba(52,211,153,0.16)");
          ag.addColorStop(1, "rgba(6,21,17,0)");
          ctx.fillStyle = ag;
          ctx.fill();
        }
      } else if (theme === "rainy-night") {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#0A101A");
        g.addColorStop(1, "#111827");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(186,214,255,0.28)";
        ctx.lineWidth = 1.1;
        for (const d of drops) {
          if (animate) {
            d.y += d.vy;
            d.x -= 0.9;
            if (d.y > h) {
              if (ripples.length < 16 && Math.random() > 0.65) {
                ripples.push({ x: d.x, y: h - 18 - Math.random() * 80, r: 2, alpha: 0.4 });
              }
              d.y = -20;
              d.x = Math.random() * w;
            }
          }
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + 2, d.y - d.len);
          ctx.stroke();
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          ctx.strokeStyle = `rgba(186,214,255,${rp.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r * 1.8, rp.r * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          rp.r += 0.6;
          rp.alpha -= 0.012;
          if (rp.alpha <= 0) ripples.splice(i, 1);
        }
      } else {
        // clean-light fluid orbs
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#F8FAFC");
        g.addColorStop(1, "#ECF2F9");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          const ox = o.baseX + Math.sin(t + o.phase) * 45;
          const oy = o.baseY + Math.cos(t * 0.8 + o.phase) * 35;
          const og = ctx.createRadialGradient(ox, oy, 10, ox, oy, o.r);
          og.addColorStop(0, i % 2 === 0 ? "rgba(186,230,253,0.42)" : "rgba(224,231,255,0.4)");
          og.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (animate) {
        raf = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(performance.now());
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [theme, powerSaver]);

  if (!theme || theme === "none") return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 w-full h-full pointer-events-none"
    />
  );
};
