export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  artistPicture?: string;
  album: string;
  albumId?: string;
  cover: string;
  duration: number;
  genre: string;
  source?: string;
  explicit?: boolean;
}

export interface ArtistResult {
  id: string;
  name: string;
  picture: string;
}

export interface AlbumResult {
  id: string;
  title: string;
  artist: string;
  cover: string;
}

export interface PlaylistResult {
  id: string;
  title: string;
  creator: string;
  cover: string;
  trackCount: number;
}

export interface GroupedSearchResults {
  tracks: Track[];
  artists: ArtistResult[];
  albums: AlbumResult[];
  playlists: PlaylistResult[];
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface LyricsPayload {
  synced: boolean;
  lines: LyricLine[];
  plain: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  tracks: Track[];
  createdAt: string;
  isCustom?: boolean;
  isSaved?: boolean;
  ownerName?: string;
  coverUrl?: string;
  coverDataUrl?: string;
  coverColor?: string;
  bannerDataUrl?: string;
  bannerColor?: string;
  pinned?: boolean;
}

export interface PlayHistoryEntry {
  track: Track;
  playedAt: string;
  secondsListened: number;
}

export type ThemeMode =
  | "pure-mist"
  | "warm-paper"
  | "matcha-paper"
  | "blush-stone";
export type MaterialStyle = "solid" | "liquid";
export type StyleConcept =
  | "minimal"
  | "glass-cover"
  | "paper"
  | "brutalist"
  | "macos"
  | "oneui";
export type AccentId =
  | "vermilion"
  | "terracotta"
  | "sage"
  | "olive"
  | "cobalt"
  | "teal"
  | "rose"
  | "lavender"
  | "amber"
  | "mono";
export type FontChoice =
  | "sans"
  | "inter"
  | "space"
  | "syne"
  | "bebas"
  | "sora"
  | "condensed"
  | "serif"
  | "instrument"
  | "fraunces"
  | "mono"
  | "jetbrains";
export type TextScale = "sm" | "md" | "lg";
export type AppLanguage = "id" | "en" | "ja" | "ko" | "es" | "fr" | "de" | "pt" | "ar" | "zh";
export type StreamQuality = "atmos" | "hi_res" | "cd" | "standard" | "youtube" | "data_saver";
export type DefaultMediaView = "cover" | "lyrics";
export type DesktopPlayerLayout = "centered" | "split" | "vinyl";
export type MobilePlayerStyle = "classic" | "canvas" | "vinyl" | "radial" | "flagship" | "ipod";
export type AnimatedThemeId =
  | "none"
  | "clean-light"
  | "nature-breeze"
  | "midnight-stars"
  | "emerald-aurora"
  | "rainy-night";
export type MobileLandscapeLayout = "auto" | "split" | "cover" | "lyrics";
export type RepeatMode = "off" | "all" | "one";
export type ShareRatio = "9:16" | "4:5" | "1:1";

export type CardThemeId =
  | "neon"
  | "ocean"
  | "sunset"
  | "grape"
  | "rose"
  | "paper"
  | "mono";

export type LyricCardStyle = "glass" | "pekat" | "gradien";
export type AuthProvider = "google" | "spotify";

export interface AuthSession {
  provider: AuthProvider;
  name: string;
  email: string;
  connectedAt: string;
}

export interface UserProfile {
  name: string;
  username: string;
  bio: string;
  email: string;
  avatarColor: string;
  avatarDataUrl: string;
  bannerColor: string;
  bannerDataUrl: string;
}

export interface AppSettings {
  theme: ThemeMode;
  materialStyle: MaterialStyle;
  styleConcept?: StyleConcept;
  accent: AccentId;
  language: AppLanguage;
  font: FontChoice;
  textScale: TextScale;
  crossfadeSeconds: number;
  autoplay: boolean;
  streamQuality: StreamQuality;
  defaultMediaView: DefaultMediaView;
  desktopPlayerLayout: DesktopPlayerLayout;
  mobilePlayerStyle: MobilePlayerStyle;
  mobileLandscapeLayout: MobileLandscapeLayout;
  animatedTheme?: AnimatedThemeId;
  animatedBgPowerSaver?: boolean;
  audioEnhancementEnabled?: boolean;
  defaultShareTheme: CardThemeId;
  defaultShareRatio: ShareRatio;
  showWatermark: boolean;
  monthlyWrappedReminder: boolean;
}

export interface SleepTimerState {
  mode: "off" | "minutes" | "end-of-track";
  endsAt: number | null;
}
