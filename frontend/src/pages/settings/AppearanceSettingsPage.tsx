import React from "react";
import { THEME_OPTIONS } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { AnimatedThemeId, DesktopPlayerLayout, MaterialStyle, MobileLandscapeLayout, MobilePlayerStyle, StyleConcept } from "../../types/music";
import { CheckIcon } from "../../components/common/Icons";
import { SettingsLayout } from "./SettingsLayout";

export const AppearanceSettingsPage: React.FC = () => {
  const { settings, updateSettings } = useMelodra();
  const isId = settings.language === "id";

  return (
    <SettingsLayout
      title={isId ? "Tampilan" : "Appearance"}
      subtitle={isId ? "Pilih Solid Matte klasik atau Liquid Glass 27." : "Choose Solid Matte or Liquid Glass 27."}
    >
      {/* Konsep Tema Gaya (OS & Editorial Themes — Tanpa Manga / Solid Theme) */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Tema Gaya Antarmuka" : "Interface Theme"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: "minimal",
                label: "Minimalist",
                desc: isId ? "Bersih, lega, modern." : "Clean, airy, crisp.",
              },
              {
                id: "glass-cover",
                label: "Liquid Glass",
                desc: isId ? "Kaca lembut iOS-style." : "Soft iOS-style glass.",
              },
              {
                id: "paper",
                label: "Paper",
                desc: isId ? "Kertas hangat editorial." : "Warm editorial paper.",
              },
              {
                id: "brutalist",
                label: "Neo-Brutalism",
                desc: isId ? "Border hitam & shadow tegas." : "Thick borders & hard shadow.",
              },
              {
                id: "macos",
                label: "macOS Light",
                desc: isId ? "Abu sejuk & toolbar rapi." : "Cool gray & crisp toolbar.",
              },
              {
                id: "oneui",
                label: "One UI / Pixel",
                desc: isId ? "Sudut bulat ekstra lembut." : "Extra rounded Android vibe.",
              },
            ] as { id: StyleConcept; label: string; desc: string }[]
          ).map((sc) => {
            const active = (settings.styleConcept || "minimal") === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  updateSettings({
                    styleConcept: sc.id,
                    materialStyle: sc.id === "glass-cover" ? "liquid" : "solid",
                    ...(sc.id === "paper" ? { theme: "warm-paper" } : {}),
                    ...(sc.id === "macos" || sc.id === "oneui" ? { theme: "pure-mist" } : {}),
                  });
                }}
                className="p-3.5 rounded-2xl border text-left cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                }}
              >
                <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                  {sc.label}
                </p>
                <p className="text-[10px] mt-0.5 leading-snug" style={{ color: "var(--text-secondary)" }}>
                  {sc.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Static Light Surface Gradient Backdrop (no heavy moving animations) */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Nuansa Latar Belakang (Statis)" : "Background Backdrop (Static)"}
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { id: "none", label: isId ? "Polos Bersih" : "Clean Solid", swatch: "linear-gradient(135deg,#F4F5F7,#FFFFFF)", desc: isId ? "Minimal & tajam" : "Crisp solid" },
              { id: "clean-light", label: "Soft Mist", swatch: "linear-gradient(135deg,#F8FAFC,#E1ECF7)", desc: isId ? "Gradasi terang" : "Soft light" },
              { id: "nature-breeze", label: "Sage Breeze", swatch: "linear-gradient(135deg,#EEF6EE,#D7E9D9)", desc: isId ? "Hijau lembut" : "Calm sage" },
            ] as { id: AnimatedThemeId; label: string; swatch: string; desc: string }[]
          ).map((th) => {
            const active = (settings.animatedTheme || "none") === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => updateSettings({ animatedTheme: th.id, animatedBgPowerSaver: true })}
                className="p-2.5 rounded-xl border text-left cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                }}
              >
                <div className="h-10 rounded-lg mb-2 border" style={{ background: th.swatch, borderColor: "var(--border)" }} />
                <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {th.label}
                </p>
                <p className="text-[10px] truncate" style={{ color: "var(--text-secondary)" }}>
                  {th.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Tema Permukaan" : "Surface Theme"}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {THEME_OPTIONS.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateSettings({ theme: t.id })}
                className="p-3 rounded-xl border text-left cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: "var(--surface)",
                }}
              >
                <div
                  className="h-14 rounded-lg border mb-2.5 p-2 flex items-end"
                  style={{ backgroundColor: t.bg, borderColor: t.border }}
                >
                  <div className="w-full h-5 rounded" style={{ backgroundColor: t.surface, border: `1px solid ${t.border}` }} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
                    {t.label}
                  </span>
                  {active && <CheckIcon size={16} />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Desktop-only player layout option */}
      <section className="hidden lg:block space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Layout Now Playing (Desktop)" : "Now Playing Layout (Desktop)"}
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { id: "centered", label: isId ? "Cover Tengah" : "Centered" },
              { id: "split", label: isId ? "Split Kiri-Kanan" : "Split" },
              { id: "vinyl", label: "CD / Vinyl" },
            ] as { id: DesktopPlayerLayout; label: string }[]
          ).map((opt) => {
            const active = settings.desktopPlayerLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ desktopPlayerLayout: opt.id })}
                className="min-h-[46px] px-3 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                  color: "var(--text-primary)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile player style option */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Gaya Detail Lagu (Mobile)" : "Mobile Now Playing Style"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {(
            [
              { id: "radial", label: "Poster Radial" },
              { id: "classic", label: isId ? "Cover Fade" : "Soft Fade" },
              { id: "flagship", label: "Flagship" },
              { id: "canvas", label: "Visual Canvas" },
              { id: "vinyl", label: "CD / Vinyl" },
              { id: "ipod", label: "iPod Retro" },
            ] as { id: MobilePlayerStyle; label: string }[]
          ).map((opt) => {
            const active = settings.mobilePlayerStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ mobilePlayerStyle: opt.id })}
                className="min-h-[46px] px-3 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                  color: "var(--text-primary)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Landscape layout option */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Tata Letak Landscape (Mobile)" : "Mobile Landscape Layout"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(
            [
              { id: "auto", label: isId ? "Otomatis" : "Auto" },
              { id: "split", label: isId ? "Split Cover & Lirik" : "Split" },
              { id: "cover", label: isId ? "Fokus Cover" : "Cover Focus" },
              { id: "lyrics", label: isId ? "Fokus Lirik" : "Lyrics Focus" },
            ] as { id: MobileLandscapeLayout; label: string }[]
          ).map((opt) => {
            const active = settings.mobileLandscapeLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ mobileLandscapeLayout: opt.id })}
                className="min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                  color: "var(--text-primary)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>
    </SettingsLayout>
  );
};
