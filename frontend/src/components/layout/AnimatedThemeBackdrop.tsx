import React from "react";
import { AnimatedThemeId } from "../../types/music";

interface AnimatedThemeBackdropProps {
  theme: AnimatedThemeId | undefined;
  powerSaver?: boolean;
}

/**
 * Latar belakang gradasi statis yang sangat ringan (tanpa loop canvas / animasi bergerak).
 * Memberi nuansa warna lembut sambil menjaga teks tajam dan CPU/GPU tetap hemat.
 */
export const AnimatedThemeBackdrop: React.FC<AnimatedThemeBackdropProps> = ({ theme }) => {
  if (!theme || theme === "none") return null;

  const background =
    theme === "nature-breeze"
      ? "linear-gradient(145deg, #EEF6EE 0%, #E1EFE2 50%, #F5F9F4 100%)"
      : "linear-gradient(145deg, #F8FAFC 0%, #E8F1FA 52%, #F4F5F7 100%)";

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none"
      aria-hidden="true"
      style={{ background }}
    />
  );
};
