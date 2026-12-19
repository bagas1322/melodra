import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from "../data/constants";
import { AppSettings, AuthSession, PlayHistoryEntry, Playlist, Track, UserProfile } from "../types/music";

const KEYS = {
  settings: "melodra_settings_v1",
  profile: "melodra_profile_v1",
  auth: "melodra_auth_v1",
  likes: "melodra_likes_v1",
  savedAlbums: "melodra_saved_albums_v1",
  savedArtists: "melodra_saved_artists_v1",
  playlists: "melodra_playlists_v1",
  history: "melodra_history_v1",
  searchHistory: "melodra_search_history_v1",
} as const;

export interface SavedAlbumItem {
  id: string;
  album: string;
  artist: string;
  cover: string;
}

export interface SavedArtistItem {
  id: string;
  name: string;
  cover: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be full or unavailable in private browsing.
  }
}

const VALID_LIGHT_THEMES = new Set(["pure-mist", "warm-paper", "matcha-paper", "blush-stone"]);

export const storage = {
  getSettings(): AppSettings {
    const saved = readJson<Partial<AppSettings>>(KEYS.settings, {});
    const merged: AppSettings = { ...DEFAULT_SETTINGS, ...saved };
    if (!VALID_LIGHT_THEMES.has(merged.theme)) {
      merged.theme = "pure-mist";
    }
    return merged;
  },
  setSettings(settings: AppSettings): void {
    writeJson(KEYS.settings, settings);
  },

  getProfile(): UserProfile {
    return { ...DEFAULT_PROFILE, ...readJson<Partial<UserProfile>>(KEYS.profile, {}) };
  },
  setProfile(profile: UserProfile): void {
    writeJson(KEYS.profile, profile);
  },

  getAuth(): AuthSession | null {
    return readJson<AuthSession | null>(KEYS.auth, null);
  },
  setAuth(session: AuthSession | null): void {
    if (!session) {
      localStorage.removeItem(KEYS.auth);
      return;
    }
    writeJson(KEYS.auth, session);
  },

  getLikes(): Track[] {
    return readJson<Track[]>(KEYS.likes, []);
  },
  getSavedAlbums(): SavedAlbumItem[] {
    return readJson<SavedAlbumItem[]>(KEYS.savedAlbums, []);
  },
  setSavedAlbums(albums: SavedAlbumItem[]): void {
    writeJson(KEYS.savedAlbums, albums);
  },
  getSavedArtists(): SavedArtistItem[] {
    return readJson<SavedArtistItem[]>(KEYS.savedArtists, []);
  },
  setSavedArtists(artists: SavedArtistItem[]): void {
    writeJson(KEYS.savedArtists, artists);
  },
  setLikes(tracks: Track[]): void {
    writeJson(KEYS.likes, tracks);
  },

  getPlaylists(): Playlist[] {
    return readJson<Playlist[]>(KEYS.playlists, []);
  },
  setPlaylists(playlists: Playlist[]): void {
    writeJson(KEYS.playlists, playlists);
  },

  getHistory(): PlayHistoryEntry[] {
    return readJson<PlayHistoryEntry[]>(KEYS.history, []);
  },
  setHistory(history: PlayHistoryEntry[]): void {
    // Cap history so localStorage stays compact across long-term use.
    writeJson(KEYS.history, history.slice(0, 600));
  },

  getSearchHistory(): string[] {
    return readJson<string[]>(KEYS.searchHistory, []);
  },
  setSearchHistory(items: string[]): void {
    writeJson(KEYS.searchHistory, items.slice(0, 20));
  },

  clearSearchHistory(): void {
    localStorage.removeItem(KEYS.searchHistory);
  },

  clearAllUserData(): void {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  },
};
