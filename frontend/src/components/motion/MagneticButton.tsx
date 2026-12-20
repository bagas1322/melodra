import React, { useEffect, useRef, useState } from "react";
import { HTMLMotionProps, motion, useMotionValue, useSpring } from "framer-motion";

interface MagneticButtonProps extends Omit<HTMLMotionProps<"button">, "ref"> {
  strength?: number;
  children: React.ReactNode;
}

/**
 * Rubber-band magnetic button untuk Desktop (pointer: fine).
 * Menarik halus ±4–6px mengikuti kursor dengan GPU transform,
 * serta efek membal taktil (whileTap scale 0.91) di semua perangkat.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  strength = 5,
  className = "",
  style,
  onMouseMove,
  onMouseLeave,
  children,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [canHover, setCanHover] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.5 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setCanHover(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setCanHover(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (canHover && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      rawX.set(Math.max(-1, Math.min(1, relX)) * strength);
      rawY.set(Math.max(-1, Math.min(1, relY)) * strength);
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    rawX.set(0);
    rawY.set(0);
    onMouseLeave?.(e);
  };

  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.91 }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        ...style,
        x: canHover ? x : 0,
        y: canHover ? y : 0,
        willChange: canHover ? "transform" : undefined,
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.button>
  );
};
