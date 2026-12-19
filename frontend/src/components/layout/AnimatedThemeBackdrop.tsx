import React from "react";
import { AnimatedThemeId } from "../../types/music";

interface AnimatedThemeBackdropProps {
  theme: AnimatedThemeId | undefined;
}

const STARS = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  size: i % 3 === 0 ? 3 : 2,
  delay: `${(i * 0.45) % 4}s`,
}));

const LEAVES = Array.from({ length: 10 }, (_, i) => ({
  left: `${(i * 19 + 5) % 95}%`,
  delay: `${i * 1.4}s`,
  duration: `${11 + (i % 4) * 3}s`,
}));

/**
 * Latar animasi ringan berbasis CSS/GPU (60fps di HP).
 */
export const AnimatedThemeBackdrop: React.FC<AnimatedThemeBackdropProps> = ({ theme }) => {
  if (!theme || theme === "none") return null;

  if (theme === "clean-light") {
    return (
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(155deg, #F8FAFC 0%, #EEF4FA 50%, #F5F7FB 100%)",
          }}
        />
        <div className="absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full blur-[110px] opacity-40 bg-sky-200" />
        <div className="absolute -bottom-28 -left-20 w-[380px] h-[380px] rounded-full blur-[110px] opacity-30 bg-indigo-100" />
      </div>
    );
  }

  if (theme === "nature-breeze") {
    return (
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(160deg, #EEF6EE 0%, #E2EFE3 52%, #F1F6EE 100%)",
          }}
        />
        {LEAVES.map((leaf, i) => (
          <span
            key={i}
            className="melodra-leaf absolute -top-6 w-3 h-2 rounded-full opacity-55"
            style={{
              left: leaf.left,
              backgroundColor: i % 2 === 0 ? "#6B9F78" : "#8AB894",
              animationDelay: leaf.delay,
              animationDuration: leaf.duration,
            }}
          />
        ))}
      </div>
    );
  }

  if (theme === "midnight-stars") {
    return (
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(180deg, #070B18 0%, #0D1429 60%, #090C14 100%)",
          }}
        />
        {STARS.map((s, i) => (
          <span
            key={i}
            className="melodra-star absolute rounded-full bg-white"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
            }}
          />
        ))}
        <span className="melodra-shooting-star" />
      </div>
    );
  }

  // emerald-aurora
  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(155deg, #071612 0%, #0C231D 50%, #081210 100%)",
        }}
      />
      <div className="melodra-aurora absolute -top-24 left-1/4 w-[460px] h-[460px] rounded-full blur-[120px] opacity-35 bg-emerald-500" />
      <div className="melodra-aurora absolute bottom-[-80px] right-1/5 w-[420px] h-[420px] rounded-full blur-[120px] opacity-25 bg-teal-400" />
    </div>
  );
};
