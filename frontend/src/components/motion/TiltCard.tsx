import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxDeg?: number;
}

/**
 * Kinetic 3D tilt (±6deg) + sapuan garis cahaya putih diagonal saat hover
 * khusus perangkat pointer/mouse (non-touch) agar scroll di HP tetap mulus.
 */
export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  className = "",
  maxDeg = 6,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [canHover, setCanHover] = useState(false);
  const [hovered, setHovered] = useState(false);

  const rawRX = useMotionValue(0);
  const rawRY = useMotionValue(0);
  const rotateX = useSpring(rawRX, { stiffness: 280, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRY, { stiffness: 280, damping: 24, mass: 0.6 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setCanHover(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setCanHover(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRY.set((px - 0.5) * maxDeg * 2);
    rawRX.set(-(py - 0.5) * maxDeg * 2);
  };

  const handleLeave = () => {
    setHovered(false);
    rawRX.set(0);
    rawRY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseEnter={() => canHover && setHovered(true)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={
        canHover
          ? {
              rotateX,
              rotateY,
              transformPerspective: 800,
              willChange: "transform",
            }
          : undefined
      }
      className={`relative ${className}`}
    >
      {children}
      {canHover && (
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={
            hovered
              ? { x: ["-110%", "140%"], opacity: [0, 0.9, 0] }
              : { x: "-110%", opacity: 0 }
          }
          transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
          style={{
            background:
              "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.24) 50%, transparent 65%)",
          }}
        />
      )}
    </motion.div>
  );
};
