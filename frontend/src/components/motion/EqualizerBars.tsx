import React from "react";
import { motion } from "framer-motion";

interface EqualizerBarsProps {
  isPlaying: boolean;
  color?: string;
  className?: string;
}

const BARS = [
  { keyframes: [0.28, 0.95, 0.42, 0.85, 0.28], duration: 0.92, delay: 0 },
  { keyframes: [0.65, 0.3, 1.0, 0.48, 0.65], duration: 0.78, delay: 0.14 },
  { keyframes: [0.35, 0.88, 0.26, 0.92, 0.35], duration: 0.86, delay: 0.08 },
  { keyframes: [0.72, 0.4, 0.82, 0.32, 0.72], duration: 0.74, delay: 0.2 },
];

/**
 * Waveform Equalizer Bars organik berbasis GPU (scaleY):
 * berirama acak terpola saat `isPlaying === true`, melandai datar halus saat pause.
 */
export const EqualizerBars: React.FC<EqualizerBarsProps> = ({
  isPlaying,
  color = "currentColor",
  className = "",
}) => {
  return (
    <span
      className={`inline-flex items-end gap-[2.5px] h-3.5 shrink-0 ${className}`}
      aria-hidden="true"
    >
      {BARS.map((bar, idx) => (
        <motion.span
          key={idx}
          className="w-[2.5px] h-full rounded-full origin-bottom"
          style={{ backgroundColor: color, willChange: "transform" }}
          animate={
            isPlaying
              ? { scaleY: bar.keyframes }
              : { scaleY: 0.22 }
          }
          transition={
            isPlaying
              ? {
                  duration: bar.duration,
                  delay: bar.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
              : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
          }
        />
      ))}
    </span>
  );
};
