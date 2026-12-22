import React from "react";
import { ExternalLink } from "lucide-react";
import { useMelodra } from "../../store/useMelodraStore";
import { SettingsLayout } from "./SettingsLayout";

// Edit creator profile & social links in one place here.
const CREATOR_CONFIG = {
  name: "Melodra Developer",
  role: "Creator & Full Stack Developer",
  avatarInitials: "MD",
  github: "https://github.com/rajibjugi02-ctrl",
  instagram: "https://www.instagram.com/zaestraa/",
  tiktok: "https://www.tiktok.com/@zaevraa",
};

const GithubIcon: React.FC = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.15-1.11-1.46-1.11-1.46-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
  </svg>
);

const InstagramIcon: React.FC = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

const TikTokIcon: React.FC = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.34 0 .66.06.96.16V9.02a6.34 6.34 0 0 0-.96-.08A6.33 6.33 0 0 0 3 15.28 6.33 6.33 0 0 0 9.33 21.6a6.33 6.33 0 0 0 6.34-6.32V8.69a8.24 8.24 0 0 0 4.82 1.55V6.79a4.85 4.85 0 0 1-.9-.1Z" />
  </svg>
);

export const AboutSettingsPage: React.FC = () => {
  const { settings } = useMelodra();
  const isId = settings.language === "id";

  const stackRows = [
    { label: isId ? "Metadata Katalog" : "Catalog Metadata", value: "Deezer / iTunes API" },
    { label: isId ? "Lirik Sinkron" : "Synced Lyrics", value: "LRCLIB API" },
    { label: isId ? "Stream Engine" : "Stream Engine", value: "Piped / Invidious + YouTube IFrame" },
    { label: "UI & Motion", value: "React + Tailwind CSS + Framer Motion" },
    { label: isId ? "Mode Offline" : "Offline Mode", value: "PWA Service Worker" },
  ];

  const socials = [
    { label: "GitHub", href: CREATOR_CONFIG.github, icon: <GithubIcon /> },
    { label: "Instagram", href: CREATOR_CONFIG.instagram, icon: <InstagramIcon /> },
    { label: "TikTok", href: CREATOR_CONFIG.tiktok, icon: <TikTokIcon /> },
  ];

  return (
    <SettingsLayout title={isId ? "Tentang Melodra" : "About Melodra"}>
      {/* Minimalist Editorial Header */}
      <section
        className="rounded-2xl border p-6 flex flex-col items-center text-center gap-3"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center font-display text-2xl font-bold border"
          style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--accent)" }}
        >
          M
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-center gap-2">
            <h2 className="font-display text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
              Melodra
            </h2>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)", backgroundColor: "var(--bg)" }}
            >
              v1.0.0
            </span>
          </div>
          <p className="text-xs leading-relaxed max-w-md" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Melodra adalah web app pemutar musik modern lintas perangkat yang menghadirkan streaming lagu penuh, lirik tersinkronisasi bergaya editorial, Listen Together untuk mendengarkan bareng secara real-time, Audio Lab (Reverb konser & Bass Boost), beragam tema editorial seperti Paper, Liquid Glass, macOS Light, dan Neo-Brutalism, serta fitur berbagi lirik dan kartu musik kreatif."
              : "Melodra is a modern cross-device web music player featuring full-track streaming, editorial synced lyrics, real-time Listen Together rooms, Audio Lab (concert reverb & bass boost), global editorial themes including Paper, Liquid Glass, macOS Light, and Neo-Brutalism, plus creative lyric and card sharing."}
          </p>
        </div>
      </section>

      {/* Creator Card with GitHub, Instagram, TikTok */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm shrink-0"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {CREATOR_CONFIG.avatarInitials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: "var(--text-primary)" }}>
              {CREATOR_CONFIG.name}
            </p>
            <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
              {CREATOR_CONFIG.role}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {socials.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noreferrer"
              className="min-h-[42px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--bg)",
                color: "var(--text-primary)",
              }}
            >
              {s.icon}
              <span className="truncate">{s.label}</span>
              <ExternalLink size={11} className="opacity-50 hidden sm:inline shrink-0" />
            </a>
          ))}
        </div>
      </section>

      {/* Data Sources & Tech Stack */}
      <section className="space-y-1.5">
        <h3
          className="px-4 text-[11px] font-semibold uppercase tracking-widest"
          style={{ color: "var(--text-secondary)" }}
        >
          {isId ? "SUMBER DATA & TEKNOLOGI" : "DATA SOURCES & STACK"}
        </h3>
        <div
          className="rounded-2xl divide-y border overflow-hidden"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        >
          {stackRows.map((r) => (
            <div
              key={r.label}
              className="px-4 py-3.5 flex items-center justify-between gap-4 text-sm"
              style={{ borderColor: "var(--border)" }}
            >
              <span style={{ color: "var(--text-secondary)" }}>{r.label}</span>
              <span className="font-medium text-right" style={{ color: "var(--text-primary)" }}>
                {r.value}
              </span>
            </div>
          ))}
        </div>
      </section>
    </SettingsLayout>
  );
};
