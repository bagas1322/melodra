import React from "react";
import { ACCENT_OPTIONS, THEME_OPTIONS } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { AnimatedThemeId, DesktopPlayerLayout, MaterialStyle, MobileLandscapeLayout, MobilePlayerStyle, StyleConcept } from "../../types/music";
import { CheckIcon } from "../../components/common/Icons";
import { SettingsLayout } from "./SettingsLayout";

export const AppearanceSettingsPage: React.FC = () => {
  const { settings, updateSettings } = useMelodra();
  const isId = settings.language === "id";
  const isLight =
    settings.theme === "warm-paper" ||
    settings.theme === "pure-mist" ||
    settings.theme === "matcha-paper" ||
    settings.theme === "blush-stone";

  return (
    <SettingsLayout
      title={isId ? "Tampilan" : "Appearance"}
      subtitle={isId ? "Pilih Solid Matte klasik atau Liquid Glass 27." : "Choose Solid Matte or Liquid Glass 27."}
    >
      {/* Konsep Tema Gaya (Style Concept) */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Konsep Tema Gaya" : "Style Concept"}
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              {
                id: "minimal",
                label: isId ? "Minimalis / Modern" : "Minimal / Modern",
                desc: isId ? "Bersih, lega, tajam." : "Clean, airy, crisp.",
              },
              {
                id: "brutalist",
                label: "Neo-Brutalism",
                desc: isId ? "Border tebal & shadow tegas." : "Thick borders & hard shadow.",
              },
              {
                id: "manga",
                label: "Anime / Manga",
                desc: isId ? "Halftone dots & nuansa komik." : "Halftone dots & ink frame.",
              },
              {
                id: "glass-cover",
                label: "Liquid Glass Cover",
                desc: isId ? "Blur warna cover lagu aktif." : "Apple Music cover blur.",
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
                    ...(sc.id === "glass-cover" ? { materialStyle: "liquid" } : {}),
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

      {/* Dual-mode Material Style: Solid Matte vs Liquid Glass 27 */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Gaya Tema Utama" : "Primary Theme Style"}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              {
                id: "solid",
                title: "Solid Matte",
                desc: isId ? "Klasik Melodra, solid bersih tanpa blur." : "Classic flat solid surfaces.",
              },
              {
                id: "liquid",
                title: "Liquid Glass 27",
                desc: isId ? "Kaca cair transparan dengan blur & highlight." : "Translucent glass with blur & specular edge.",
              },
            ] as { id: MaterialStyle; title: string; desc: string }[]
          ).map((m) => {
            const active = settings.materialStyle === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => updateSettings({ materialStyle: m.id })}
                className="p-4 rounded-2xl border text-left cursor-pointer transition-colors melodra-glass"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    {m.title}
                  </span>
                  {active && <CheckIcon size={16} />}
                </div>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {m.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Animated Background Themes */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Tema Animasi Background" : "Animated Background Theme"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {(
            [
              { id: "none", label: isId ? "Standar" : "None", swatch: "linear-gradient(135deg,#232320,#111110)", desc: isId ? "Tanpa animasi" : "Static" },
              { id: "clean-light", label: "Clean Light", swatch: "linear-gradient(135deg,#F8FAFC,#DCEAF7)", desc: isId ? "Terang lembut" : "Airy light" },
              { id: "nature-breeze", label: "Nature Breeze", swatch: "linear-gradient(135deg,#E2EFE3,#9BC4A3)", desc: isId ? "Daun jatuh" : "Falling leaves" },
              { id: "midnight-stars", label: "Midnight Stars", swatch: "linear-gradient(135deg,#070B18,#1E293B)", desc: isId ? "Bintang berkelip & jatuh" : "Twinkling & shooting stars" },
              { id: "emerald-aurora", label: "Emerald Aurora", swatch: "linear-gradient(135deg,#071612,#10B981)", desc: isId ? "Gelombang aurora" : "Flowing aurora" },
              { id: "rainy-night", label: "Rainy Night", swatch: "linear-gradient(135deg,#0A101A,#334155)", desc: isId ? "Hujan & riak kaca" : "Rain & glass ripples" },
            ] as { id: AnimatedThemeId; label: string; swatch: string; desc: string }[]
          ).map((th) => {
            const active = (settings.animatedTheme || "none") === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => updateSettings({ animatedTheme: th.id })}
                className="p-2.5 rounded-xl border text-left cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                }}
              >
                <div className="h-10 rounded-lg mb-2 border border-white/10" style={{ background: th.swatch }} />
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
        <button
          type="button"
          onClick={() => updateSettings({ animatedBgPowerSaver: !settings.animatedBgPowerSaver })}
          className="w-full p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          <div className="text-left">
            <p className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
              {isId ? "Animasi Latar Belakang" : "Background Animation"}
            </p>
            <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {settings.animatedBgPowerSaver
                ? isId
                  ? "Mode Hemat Daya (statis, ramah baterai)"
                  : "Power Saver (static)"
                : isId
                  ? "Aktif (60fps HTML5 Canvas)"
                  : "Active (60fps HTML5 Canvas)"}
            </p>
          </div>
          <span
            className="px-3 py-1 rounded-full text-[11px] font-bold"
            style={{
              backgroundColor: settings.animatedBgPowerSaver ? "var(--bg)" : "var(--accent)",
              color: settings.animatedBgPowerSaver ? "var(--text-secondary)" : "var(--accent-ink)",
            }}
          >
            {settings.animatedBgPowerSaver ? (isId ? "Hemat" : "Saver") : isId ? "Aktif" : "On"}
          </span>
        </button>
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

      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Warna Aksen Solid" : "Solid Accent Color"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {ACCENT_OPTIONS.map((acc) => {
            const active = settings.accent === acc.id;
            const swatch = acc.id === "mono" ? (isLight ? "#181816" : "#F2EFE9") : acc.hex;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => updateSettings({ accent: acc.id })}
                className="p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors"
                style={{
                  borderColor: active ? swatch : "var(--border)",
                  backgroundColor: "var(--surface)",
                }}
              >
                <span
                  className="w-6 h-6 rounded-full shrink-0 border"
                  style={{ backgroundColor: swatch, borderColor: "var(--border)" }}
                />
                <div className="text-left min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                    {acc.name}
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--text-secondary)" }}>
                    {swatch}
                  </p>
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
