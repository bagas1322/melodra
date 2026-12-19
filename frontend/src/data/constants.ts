import { AccentId, AppLanguage, AppSettings, CardThemeId, FontChoice, ShareRatio, ThemeMode, UserProfile } from "../types/music";

export interface GenreItem {
  slug: string;
  label: string;
  query: string;
  bg: string;
  ink: string;
}

export const GENRES: GenreItem[] = [
  { slug: "pop", label: "Pop", query: "pop indonesia hits", bg: "#C84B31", ink: "#F8F6F2" },
  { slug: "indie", label: "Indie", query: "indie indonesia", bg: "#4A6B5D", ink: "#F8F6F2" },
  { slug: "rnb", label: "R&B", query: "r&b soul", bg: "#2E4A62", ink: "#F8F6F2" },
  { slug: "hip-hop", label: "Hip-Hop", query: "hip hop rap", bg: "#232320", ink: "#F2EFE9" },
  { slug: "dj-remix", label: "DJ/Remix", query: "dj remix viral", bg: "#6E5438", ink: "#F8F6F2" },
  { slug: "acoustic", label: "Akustik", query: "acoustic indonesia", bg: "#4B4E44", ink: "#F8F6F2" },
];

export const ACCENT_OPTIONS: { id: AccentId; name: string; hex: string }[] = [
  { id: "vermilion", name: "Muted Vermilion", hex: "#C84B31" },
  { id: "terracotta", name: "Clay Terracotta", hex: "#B85C47" },
  { id: "sage", name: "Forest Sage", hex: "#4A6B5D" },
  { id: "olive", name: "Olive Moss", hex: "#5C6F4D" },
  { id: "cobalt", name: "Slate Cobalt", hex: "#3B5B7E" },
  { id: "teal", name: "Steel Teal", hex: "#3A6B72" },
  { id: "rose", name: "Clay Rose", hex: "#A45A68" },
  { id: "lavender", name: "Dusty Lavender", hex: "#6C6382" },
  { id: "amber", name: "Warm Amber", hex: "#C47F2B" },
  { id: "mono", name: "Monochrome Ink", hex: "#F2EFE9" },
];

export const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  bg: string;
  surface: string;
  border: string;
  ink: string;
}[] = [
  { id: "obsidian-soft", label: "Obsidian Soft", bg: "#111110", surface: "#191917", border: "#2A2A27", ink: "#F2EFE9" },
  { id: "matte-charcoal", label: "Matte Charcoal", bg: "#141517", surface: "#1C1E21", border: "#2C2F33", ink: "#F0F2F5" },
  { id: "nordic-slate", label: "Nordic Slate", bg: "#12171D", surface: "#19212A", border: "#27323E", ink: "#EDF2F7" },
  { id: "espresso-cream", label: "Espresso Cream", bg: "#191412", surface: "#231C19", border: "#342A25", ink: "#F3ECE6" },
  { id: "warm-paper", label: "Warm Paper", bg: "#F5F2EB", surface: "#FFFFFF", border: "#E4DFD4", ink: "#181816" },
  { id: "pure-mist", label: "Pure Mist", bg: "#F4F5F7", surface: "#FFFFFF", border: "#E2E5E9", ink: "#17181A" },
  { id: "matcha-paper", label: "Matcha Paper", bg: "#F1F4EF", surface: "#FBFCFA", border: "#DCE2D8", ink: "#1D241C" },
  { id: "blush-stone", label: "Blush Stone", bg: "#F6F1F0", surface: "#FCFAF9", border: "#E5DCDA", ink: "#241D1D" },
];

export const LANGUAGE_OPTIONS: {
  id: AppLanguage;
  native: string;
  english: string;
  region: string;
}[] = [
  { id: "id", native: "Bahasa Indonesia", english: "Indonesian", region: "ID" },
  { id: "en", native: "English", english: "English (US/UK)", region: "EN" },
  { id: "ja", native: "日本語", english: "Japanese", region: "JP" },
  { id: "ko", native: "한국어", english: "Korean", region: "KR" },
  { id: "es", native: "Español", english: "Spanish", region: "ES" },
  { id: "fr", native: "Français", english: "French", region: "FR" },
  { id: "de", native: "Deutsch", english: "German", region: "DE" },
  { id: "pt", native: "Português", english: "Portuguese", region: "PT" },
  { id: "ar", native: "العربية", english: "Arabic", region: "AR" },
  { id: "zh", native: "中文", english: "Chinese", region: "ZH" },
];

export const FONT_OPTIONS: {
  id: FontChoice;
  label: string;
  sample: string;
  family: string;
  tag: string;
}[] = [
  { id: "sans", label: "Clean Sans", sample: "DM Sans", family: '"DM Sans", sans-serif', tag: "Modern" },
  { id: "space", label: "Geometric Grotesk", sample: "Space Grotesk", family: '"Space Grotesk", sans-serif', tag: "Tech" },
  { id: "condensed", label: "Tall Condensed", sample: "Barlow Condensed", family: '"Barlow Condensed", sans-serif', tag: "Poster" },
  { id: "serif", label: "Editorial Serif", sample: "Newsreader", family: '"Newsreader", Georgia, serif', tag: "Classic" },
  { id: "instrument", label: "Atelier Serif", sample: "Instrument Serif", family: '"Instrument Serif", Georgia, serif', tag: "Editorial" },
  { id: "fraunces", label: "Soft Display", sample: "Fraunces", family: '"Fraunces", Georgia, serif', tag: "Warm" },
  { id: "mono", label: "Studio Mono", sample: "IBM Plex Mono", family: '"IBM Plex Mono", monospace', tag: "Minimal" },
];

export const BANNER_COLOR_OPTIONS = [
  "#C84B31",
  "#4A6B5D",
  "#3B5B7E",
  "#A45A68",
  "#C47F2B",
  "#232426",
];

export interface CardThemeDef {
  id: CardThemeId;
  name: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
  dot: string;
  fontStyle: "sans" | "condensed" | "serif";
}

export const CARD_THEMES: CardThemeDef[] = [
  {
    id: "neon",
    name: "Neon",
    bg: "#0E100C",
    surface: "#171B13",
    text: "#F5F7F0",
    muted: "#9BA391",
    accent: "#C6F135",
    border: "#2D3524",
    dot: "#C6F135",
    fontStyle: "condensed",
  },
  {
    id: "ocean",
    name: "Ocean",
    bg: "#0B1F3A",
    surface: "#112C50",
    text: "#F8FAFC",
    muted: "#93B4DC",
    accent: "#3B82F6",
    border: "#1E4273",
    dot: "#3B82F6",
    fontStyle: "sans",
  },
  {
    id: "sunset",
    name: "Sunset",
    bg: "#26140E",
    surface: "#381E15",
    text: "#FFF7ED",
    muted: "#D9A989",
    accent: "#F59E0B",
    border: "#5A2E1D",
    dot: "#EA580C",
    fontStyle: "condensed",
  },
  {
    id: "grape",
    name: "Grape",
    bg: "#241338",
    surface: "#331C4E",
    text: "#FAF5FF",
    muted: "#C4A8E0",
    accent: "#C084FC",
    border: "#4C2B73",
    dot: "#C084FC",
    fontStyle: "serif",
  },
  {
    id: "rose",
    name: "Rose",
    bg: "#3A1221",
    surface: "#4E1A2D",
    text: "#FFF1F5",
    muted: "#DF9FB5",
    accent: "#F9A8D4",
    border: "#6C2640",
    dot: "#F9A8D4",
    fontStyle: "serif",
  },
  {
    id: "paper",
    name: "Paper",
    bg: "#F4EFE6",
    surface: "#E9E1D3",
    text: "#181614",
    muted: "#5E584F",
    accent: "#E84A27",
    border: "#CFC6B6",
    dot: "#E84A27",
    fontStyle: "serif",
  },
  {
    id: "mono",
    name: "Mono",
    bg: "#111110",
    surface: "#1E1E1C",
    text: "#FFFFFF",
    muted: "#A3A39E",
    accent: "#FFFFFF",
    border: "#343430",
    dot: "#FFFFFF",
    fontStyle: "sans",
  },
];

export const SHARE_RATIOS: { id: ShareRatio; label: string; width: number; height: number }[] = [
  { id: "1:1", label: "1:1 Square", width: 1080, height: 1080 },
  { id: "4:5", label: "4:5 Feed", width: 1080, height: 1350 },
  { id: "9:16", label: "9:16 Story", width: 1080, height: 1920 },
];

export const SOLID_LYRIC_SWATCHES = [
  { id: "vermilion", label: "Vermilion", bg: "#C84B31", text: "#FFFFFF", muted: "#F3CFC6" },
  { id: "black", label: "Black", bg: "#111110", text: "#F2EFE9", muted: "#9A9891" },
  { id: "cream", label: "Cream", bg: "#F4EFE6", text: "#181614", muted: "#5F594F" },
  { id: "cobalt", label: "Cobalt", bg: "#0B1F3A", text: "#F8FAFC", muted: "#9BB8DE" },
] as const;

export const DEFAULT_PROFILE: UserProfile = {
  name: "Pendengar Melodra",
  username: "pendengar",
  bio: "",
  email: "",
  avatarColor: "#4A6B5D",
  avatarDataUrl: "",
  bannerColor: "#C84B31",
  bannerDataUrl: "",
};

export const AUDIO_QUALITY_OPTIONS: {
  id: "atmos" | "hi_res" | "cd" | "standard" | "youtube" | "data_saver";
  label: string;
  badge: string;
  description: string;
}[] = [
  { id: "atmos", label: "Dolby Atmos", badge: "ATMOS", description: "Spatial Immersive Audio • Master Audio" },
  { id: "hi_res", label: "Hi-Res Lossless", badge: "HI-RES", description: "Up to 24-bit / 192 kHz • Lossless FLAC" },
  { id: "cd", label: "CD Lossless", badge: "CD", description: "16-bit / 44.1 kHz • Lossless FLAC" },
  { id: "standard", label: "Standard Quality", badge: "320 kbps", description: "Up to 320 kbps • MP3 / AAC" },
  { id: "youtube", label: "YouTube Music", badge: "YOUTUBE", description: "128–256 kbps • AAC / Opus stream" },
  { id: "data_saver", label: "Data Saver", badge: "DATA SAVER", description: "Low-bitrate audio untuk hemat kuota" },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "obsidian-soft",
  materialStyle: "solid",
  accent: "vermilion",
  language: "id",
  font: "sans",
  textScale: "md",
  crossfadeSeconds: 0,
  autoplay: true,
  streamQuality: "standard",
  defaultMediaView: "cover",
  desktopPlayerLayout: "split",
  mobilePlayerStyle: "classic",
  mobileLandscapeLayout: "auto",
  defaultShareTheme: "neon",
  defaultShareRatio: "9:16",
  showWatermark: true,
  monthlyWrappedReminder: true,
};

export const FORMAT_DURATION = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};
