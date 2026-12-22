import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchArtistDetail,
  fetchAudioStream,
  fetchCharts,
  fetchGenreTracks,
  fetchLyrics,
} from "../services/api";
import { audioEngine } from "../services/audioEngine";
import { webAudioEnhancer } from "../services/audioEnhancer";
import { prefetchAudioSource, resolveAudioSource } from "../services/audioResolver";
import { youtubeIframeEngine } from "../services/youtubeIframeEngine";
import { useAuth } from "../context/AuthContext";
import { buildUserKey, loadCloudUserData, saveCloudUserData } from "../services/cloudSync";
import { isSupabaseConfigured } from "../services/supabaseClient";
import { SavedAlbumItem, SavedArtistItem, storage } from "../services/storage";
import {
  AppSettings,
  AuthProvider,
  AuthSession,
  LyricsPayload,
  PlayHistoryEntry,
  Playlist,
  RepeatMode,
  SleepTimerState,
  Track,
  UserProfile,
} from "../types/music";

interface MelodraContextValue {
  // Player state
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  isLoadingStream: boolean;
  activeEngine: "audio" | "iframe";
  streamError: string | null;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  lyrics: LyricsPayload | null;
  isLoadingLyrics: boolean;
  sleepTimer: SleepTimerState;

  // Library & persistence
  likes: Track[];
  savedAlbums: SavedAlbumItem[];
  savedArtists: SavedArtistItem[];
  playlists: Playlist[];
  history: PlayHistoryEntry[];
  searchHistory: string[];
  profile: UserProfile;
  authSession: AuthSession | null;
  settings: AppSettings;

  // Toast
  toast: string | null;
  showToast: (message: string) => void;

  // Player actions
  playTrack: (track: Track, newQueue?: Track[]) => Promise<void>;
  playTrackWithSmartQueue: (track: Track) => Promise<void>;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  playNext: () => void;
  playPrev: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueueNext: (track: Track) => void;
  addToQueueLast: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  reorderQueue: (newQueue: Track[]) => void;
  setSleepTimer: (mode: "off" | "end-of-track" | number) => void;

  // Library actions
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
  isAlbumSaved: (albumId: string) => boolean;
  toggleSaveAlbum: (album: SavedAlbumItem) => void;
  isArtistSaved: (artistId: string) => boolean;
  toggleSaveArtist: (artist: SavedArtistItem) => void;
  createPlaylist: (name: string, description?: string) => Playlist;
  savePublicPlaylist: (playlist: {
    id: string;
    title: string;
    creator: string;
    description: string;
    cover: string;
    tracks: Track[];
  }) => void;
  duplicatePlaylist: (playlist: {
    title: string;
    description: string;
    cover: string;
    tracks: Track[];
  }) => Playlist;
  updatePlaylist: (
    id: string,
    patch: Partial<
      Pick<
        Playlist,
        "name" | "description" | "coverDataUrl" | "coverColor" | "bannerDataUrl" | "bannerColor" | "pinned" | "tracks"
      >
    >
  ) => void;
  togglePinPlaylist: (id: string) => void;
  deletePlaylist: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  addSearchHistory: (query: string) => void;
  removeSearchHistoryItem: (query: string) => void;
  clearSearchHistory: () => void;
  removeHistoryItem: (playedAt: string) => void;
  clearPlayHistory: () => void;

  // Settings & profile
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  loginWithProvider: (provider: AuthProvider) => void;
  logoutAccount: () => void;
  resetLocalSession: () => void;
}

const MelodraContext = createContext<MelodraContextValue | null>(null);

export const MelodraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user: oauthUser, provider: oauthProvider } = useAuth();
  const [settings, setSettings] = useState<AppSettings>(() => storage.getSettings());
  const [profile, setProfile] = useState<UserProfile>(() => storage.getProfile());
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => storage.getAuth());
  const [likes, setLikes] = useState<Track[]>(() => storage.getLikes());
  const [savedAlbums, setSavedAlbums] = useState<SavedAlbumItem[]>(() => storage.getSavedAlbums());
  const [savedArtists, setSavedArtists] = useState<SavedArtistItem[]>(() => storage.getSavedArtists());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => storage.getPlaylists());
  const [history, setHistory] = useState<PlayHistoryEntry[]>(() => storage.getHistory());
  const [searchHistory, setSearchHistory] = useState<string[]>(() => storage.getSearchHistory());

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingStream, setIsLoadingStream] = useState(false);
  const [activeEngine, setActiveEngine] = useState<"audio" | "iframe">("audio");
  const [streamError, setStreamError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [lyrics, setLyrics] = useState<LyricsPayload | null>(null);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState(false);
  const [sleepTimer, setSleepTimerState] = useState<SleepTimerState>({ mode: "off", endsAt: null });
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const playRequestIdRef = useRef(0);
  const activePlaybackSourceRef = useRef<"audio" | "iframe">("audio");
  const lastRecordedTrackIdRef = useRef<string | null>(null);
  const listenedSecondsRef = useRef(0);
  const currentTrackRef = useRef<Track | null>(null);
  const lyricsRef = useRef<LyricsPayload | null>(null);
  const queueRef = useRef<Track[]>([]);
  const repeatRef = useRef<RepeatMode>("off");
  const shuffleRef = useRef(false);
  const autoplayRef = useRef(true);
  const sleepTimerRef = useRef<SleepTimerState>({ mode: "off", endsAt: null });
  const shouldAutoPlayRef = useRef(false);
  const autoSkipCountRef = useRef(0);
  const playNextRef = useRef<() => void>(() => {});
  const cappedEndTrackIdRef = useRef<string | null>(null);

  currentTrackRef.current = currentTrack;
  lyricsRef.current = lyrics;
  queueRef.current = queue;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;
  autoplayRef.current = settings.autoplay;
  sleepTimerRef.current = sleepTimer;

  useEffect(() => {
    cappedEndTrackIdRef.current = null;
  }, [currentTrack?.id]);

  /**
   * Mencegah durasi membengkak (mis. lagu 5 menit terbaca 10 menit karena VBR header / silent tail).
   * Jika durasi stream > durasi katalog + 25 detik, tetap kunci ke durasi katalog asli.
   */
  const resolveSafeDuration = useCallback((reported: number, catalogDuration: number): number => {
    const rep = Number.isFinite(reported) && reported > 0 ? reported : 0;
    const lyr = lyricsRef.current;
    const lyrEnd =
      lyr?.synced && lyr.lines.length > 0
        ? Math.max(0, Number(lyr.lines[lyr.lines.length - 1].time || 0) + 12)
        : 0;
    const cat =
      Number.isFinite(catalogDuration) && catalogDuration > 0
        ? catalogDuration
        : lyrEnd;
    // Detect exact Safari/iOS 2x VBR duration doubling or padded/silent-tail streams
    if (cat > 0 && rep > cat + 10) return cat;
    if (cat > 0 && rep > cat * 1.15) return cat;
    if (lyrEnd > 40 && rep > lyrEnd + 35) return lyrEnd;
    return rep || cat;
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Apply appearance & typography tokens immediately on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", settings.theme);
    root.setAttribute("data-material", settings.materialStyle || "solid");
    root.setAttribute("data-style-concept", settings.styleConcept || "minimal");
    root.setAttribute("data-accent", settings.accent);
    root.setAttribute("data-font", settings.font);
    root.setAttribute("data-scale", settings.textScale);
    root.setAttribute("lang", settings.language);
    root.setAttribute("dir", settings.language === "ar" ? "rtl" : "ltr");
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const color =
        settings.theme === "warm-paper"
          ? "#F5F2EB"
          : settings.theme === "matcha-paper"
            ? "#F1F4EF"
            : settings.theme === "blush-stone"
              ? "#F6F1F0"
              : "#F4F5F7";
      metaTheme.setAttribute("content", color);
    }
    storage.setSettings(settings);
  }, [settings]);

  useEffect(() => storage.setProfile(profile), [profile]);
  useEffect(() => storage.setAuth(authSession), [authSession]);
  useEffect(() => storage.setLikes(likes), [likes]);
  useEffect(() => storage.setSavedAlbums(savedAlbums), [savedAlbums]);
  useEffect(() => storage.setSavedArtists(savedArtists), [savedArtists]);
  useEffect(() => storage.setPlaylists(playlists), [playlists]);
  useEffect(() => storage.setHistory(history), [history]);
  useEffect(() => storage.setSearchHistory(searchHistory), [searchHistory]);

  // Automatic Supabase cloud sync: pull & merge on login, debounced save on changes.
  const cloudHydratedKeyRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const cloudUserKey = useMemo(
    () => (oauthUser ? buildUserKey(oauthUser, oauthProvider) : null),
    [oauthProvider, oauthUser]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !cloudUserKey || !oauthUser) {
      cloudHydratedKeyRef.current = null;
      return;
    }
    if (cloudHydratedKeyRef.current === cloudUserKey) return;

    let cancelled = false;
    loadCloudUserData(cloudUserKey)
      .then((cloud) => {
        if (cancelled) return;
        if (cloud) {
          if (cloud.profile && cloud.profile.name) {
            setProfile((prev) => ({ ...prev, ...cloud.profile }));
          }
          if (cloud.likes && cloud.likes.length > 0) {
            setLikes((prev) => {
              const map = new Map<string, Track>();
              [...cloud.likes!, ...prev].forEach((t) => map.set(t.id, t));
              return Array.from(map.values());
            });
          }
          if (cloud.playlists && cloud.playlists.length > 0) {
            setPlaylists((prev) => {
              const map = new Map<string, Playlist>();
              [...cloud.playlists!, ...prev].forEach((p) => map.set(p.id, p));
              return Array.from(map.values());
            });
          }
          if (cloud.savedAlbums && cloud.savedAlbums.length > 0) {
            setSavedAlbums((prev) => {
              const map = new Map<string, SavedAlbumItem>();
              [...cloud.savedAlbums!, ...prev].forEach((a) => map.set(a.id, a));
              return Array.from(map.values());
            });
          }
          if (cloud.savedArtists && cloud.savedArtists.length > 0) {
            setSavedArtists((prev) => {
              const map = new Map<string, SavedArtistItem>();
              [...cloud.savedArtists!, ...prev].forEach((a) => map.set(a.id, a));
              return Array.from(map.values());
            });
          }
          if (cloud.history && cloud.history.length > 0) {
            setHistory((prev) => {
              const map = new Map<string, PlayHistoryEntry>();
              [...cloud.history!, ...prev].forEach((h) => map.set(`${h.track.id}:${h.playedAt}`, h));
              return Array.from(map.values())
                .sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime())
                .slice(0, 500);
            });
          }
        }
        cloudHydratedKeyRef.current = cloudUserKey;
      })
      .catch(() => {
        cloudHydratedKeyRef.current = cloudUserKey;
      });

    return () => {
      cancelled = true;
    };
  }, [cloudUserKey, oauthUser]);

  useEffect(() => {
    if (!isSupabaseConfigured || !cloudUserKey || !oauthUser) return;
    if (cloudHydratedKeyRef.current !== cloudUserKey) return;
    if (cloudSaveTimerRef.current) window.clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = window.setTimeout(() => {
      void saveCloudUserData(cloudUserKey, oauthUser.email || "", {
        profile,
        likes,
        playlists,
        savedAlbums,
        savedArtists,
        history,
      });
    }, 1500);
    return () => {
      if (cloudSaveTimerRef.current) window.clearTimeout(cloudSaveTimerRef.current);
    };
  }, [cloudUserKey, history, likes, oauthUser, playlists, profile, savedAlbums, savedArtists]);

  const recordHistory = useCallback((track: Track, seconds: number) => {
    setHistory((prev) => [
      { track, playedAt: new Date().toISOString(), secondsListened: Math.max(1, Math.round(seconds)) },
      ...prev,
    ]);
  }, []);

  const loadAndPlay = useCallback(
    async (track: Track, shouldRecord = true) => {
      const reqId = ++playRequestIdRef.current;
      // Pastikan tidak ada suara ganda saat berpindah lagu atau engine.
      audioEngine.pause();
      youtubeIframeEngine.stop();
      activePlaybackSourceRef.current = "audio";
      setActiveEngine("audio");
      setCurrentTrack(track);
      setStreamError(null);
      setIsLoadingStream(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setLyrics(null);
      setIsLoadingLyrics(true);

      fetchLyrics(track)
        .then((res) => {
          if (playRequestIdRef.current !== reqId) return;
          setLyrics(res);
          lyricsRef.current = res;
          if (res.synced && res.lines.length > 0) {
            const lyrEnd = Number(res.lines[res.lines.length - 1].time || 0) + 12;
            setDuration((prev) => {
              if (lyrEnd > 40 && prev > lyrEnd + 35) {
                return track.duration > 0 && track.duration <= lyrEnd + 20 ? track.duration : lyrEnd;
              }
              return prev;
            });
          }
        })
        .catch(() => {
          if (playRequestIdRef.current === reqId) setLyrics({ synced: false, lines: [], plain: "" });
        })
        .finally(() => {
          if (playRequestIdRef.current === reqId) setIsLoadingLyrics(false);
        });

      const markPlaying = (fallbackDuration?: number) => {
        if (fallbackDuration && fallbackDuration > 0) {
          const safe = resolveSafeDuration(fallbackDuration, track.duration || 0);
          if (safe > 0 && (!track.duration || track.duration <= 0)) {
            setDuration(safe);
          }
        }
        setIsPlaying(true);
        if (shouldRecord && lastRecordedTrackIdRef.current !== `${track.id}-${Date.now()}`) {
          lastRecordedTrackIdRef.current = `${track.id}-${Date.now()}`;
          listenedSecondsRef.current = 0;
          recordHistory(track, Math.min(30, track.duration || fallbackDuration || 30));
        }
      };

      const startIframeFallback = async (videoId: string, fallbackDuration?: number) => {
        audioEngine.pause();
        activePlaybackSourceRef.current = "iframe";
        setActiveEngine("iframe");
        await youtubeIframeEngine.load(videoId, true);
        if (playRequestIdRef.current !== reqId) {
          youtubeIframeEngine.stop();
          return;
        }
        markPlaying(fallbackDuration);
      };

      try {
        const preferMp4 = !audioEngine.canPlayWebmOpus();
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");

        // Di mobile (iOS/Android), prioritaskan direct audio/mp4 (3–4 MB) dari API backend
        // agar musik tetap jalan di background / layar mati & lock-screen control aktif.
        if (isMobile) {
          try {
            const { streamUrl, meta } = await fetchAudioStream(track, "m4a", false);
            if (playRequestIdRef.current !== reqId) return;
            if (!meta.isPreview) {
              youtubeIframeEngine.stop();
              activePlaybackSourceRef.current = "audio";
      setActiveEngine("audio");
              await audioEngine.load(streamUrl, true, settings.crossfadeSeconds);
              if (playRequestIdRef.current !== reqId) return;
              markPlaying(meta.duration);
              return;
            }
          } catch {
            // Lanjut ke Piped/Invidious & YouTube IFrame di bawah.
          }
        }

        const resolved = await resolveAudioSource(track, settings.streamQuality, { preferMp4 });
        if (playRequestIdRef.current !== reqId) return;

        // 1. Direct HTML5 <audio> dari Piped / Invidious / Offline cache (mendukung background play).
        if (resolved?.mode === "stream" && resolved.streamUrl) {
          try {
            youtubeIframeEngine.stop();
            activePlaybackSourceRef.current = "audio";
      setActiveEngine("audio");
            await audioEngine.load(resolved.streamUrl, true, settings.crossfadeSeconds);
            if (playRequestIdRef.current !== reqId) return;
            markPlaying(resolved.duration);
            return;
          } catch (streamErr) {
            console.warn("[Melodra direct stream failed]", streamErr);
            if (!isMobile && resolved.videoId) {
              await startIframeFallback(resolved.videoId, resolved.duration);
              return;
            }
          }
        }

        // 2. Fallback bonus ke API backend jika belum dicoba (desktop).
        if (!isMobile && !resolved?.videoId) {
          try {
            const { streamUrl, meta } = await fetchAudioStream(
              track,
              preferMp4 ? "m4a" : settings.streamQuality,
              false
            );
            if (playRequestIdRef.current !== reqId) return;
            if (!meta.isPreview) {
              youtubeIframeEngine.stop();
              activePlaybackSourceRef.current = "audio";
      setActiveEngine("audio");
              await audioEngine.load(streamUrl, true, settings.crossfadeSeconds);
              if (playRequestIdRef.current !== reqId) return;
              markPlaying(meta.duration);
              return;
            }
            if (meta.id && meta.id.length === 11) {
              await startIframeFallback(meta.id, meta.duration);
              return;
            }
          } catch {
            // Lanjut ke fallback YouTube IFrame di bawah.
          }
        }

        // 3. Fallback terakhir: YouTube IFrame Player tersembunyi (full track).
        if (resolved?.videoId) {
          await startIframeFallback(resolved.videoId, resolved.duration);
          return;
        }
        throw new Error("Semua sumber pemutaran full track sedang tidak tersedia.");
      } catch (err) {
        if (playRequestIdRef.current !== reqId) return;
        console.error("[Melodra playback error]", err);
        setIsPlaying(false);
        setStreamError(
          settings.language === "id"
            ? "Lagu ini belum bisa dimuat sekarang. Tekan Coba Lagi atau pilih lagu lain."
            : "This track could not be loaded right now. Tap Retry or pick another song."
        );
      } finally {
        if (playRequestIdRef.current === reqId) {
          setIsLoadingStream(false);
        }
      }
    },
    [recordHistory, settings.crossfadeSeconds, settings.language, settings.streamQuality]
  );

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[]) => {
      if (newQueue) {
        setQueue(newQueue);
      } else {
        setQueue((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
      }
      await loadAndPlay(track, true);
    },
    [loadAndPlay]
  );

  const playTrackWithSmartQueue = useCallback(
    async (track: Track) => {
      setQueue([track]);
      const loadPromise = loadAndPlay(track, true);

      // Build varied recommendations in the background instead of cloning raw search results.
      const dedupeTracks = (items: Track[]): Track[] => {
        const seenIds = new Set<string>([track.id]);
        const seenTitles = new Set<string>([track.title.trim().toLowerCase()]);
        const out: Track[] = [];
        for (const item of items) {
          const normTitle = item.title.trim().toLowerCase();
          if (seenIds.has(item.id) || seenTitles.has(normTitle)) continue;
          seenIds.add(item.id);
          seenTitles.add(normTitle);
          out.push(item);
          if (out.length >= 16) break;
        }
        return out;
      };

      const fetchRelated = async (): Promise<Track[]> => {
        const pool: Track[] = [];
        if (track.artistId) {
          try {
            const artist = await fetchArtistDetail(track.artistId);
            pool.push(...artist.topTracks);
          } catch {
            // Fall through to genre/chart fallback.
          }
        }
        if (pool.length < 8) {
          try {
            const slug = (track.genre || "pop").toLowerCase().replace(/[^a-z-]/g, "");
            const byGenre = await fetchGenreTracks(slug || "pop", 14);
            pool.push(...byGenre);
          } catch {
            // Fall through to global chart fallback.
          }
        }
        if (pool.length < 8) {
          try {
            const charts = await fetchCharts("id", 15);
            pool.push(...charts);
          } catch {
            // Leave queue with the chosen track only.
          }
        }
        return dedupeTracks(pool);
      };

      void fetchRelated().then((related) => {
        if (related.length > 0) {
          setQueue((prev) => {
            const first = prev[0]?.id === track.id ? [track] : prev;
            return [...first, ...related.filter((r) => !first.some((f) => f.id === r.id))];
          });
        }
      });

      await loadPromise;
    },
    [loadAndPlay]
  );

  const playNext = useCallback(() => {
    shouldAutoPlayRef.current = true;
    const activeQueue = queueRef.current;
    const activeTrack = currentTrackRef.current;
    const activeRepeat = repeatRef.current;
    const activeShuffle = shuffleRef.current;

    if (!activeTrack && activeQueue.length > 0) {
      void loadAndPlay(activeQueue[0]);
      return;
    }
    if (activeQueue.length === 0) return;

    if (activeRepeat === "one" && activeTrack) {
      if (activePlaybackSourceRef.current === "iframe") {
        youtubeIframeEngine.seek(0);
        youtubeIframeEngine.play();
      } else {
        audioEngine.seek(0);
        webAudioEnhancer.resume();
        void audioEngine.play().catch(() => {});
      }
      return;
    }

    if (activeShuffle && activeQueue.length > 1) {
      const candidates = activeQueue.filter((t) => t.id !== activeTrack?.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) void loadAndPlay(next);
      return;
    }

    const idx = activeQueue.findIndex((t) => t.id === activeTrack?.id);
    if (idx === -1) {
      void loadAndPlay(activeQueue[0]);
      return;
    }
    if (idx + 1 < activeQueue.length) {
      void loadAndPlay(activeQueue[idx + 1]);
    } else if (activeRepeat === "all" || autoplayRef.current) {
      void loadAndPlay(activeQueue[0]);
    } else {
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
    }
  }, [loadAndPlay]);
  playNextRef.current = playNext;

  const playPrev = useCallback(() => {
    const activeTime =
      activePlaybackSourceRef.current === "iframe"
        ? youtubeIframeEngine.getCurrentTime()
        : audioEngine.element.currentTime;
    if (activeTime > 3) {
      if (activePlaybackSourceRef.current === "iframe") {
        youtubeIframeEngine.seek(0);
      } else {
        audioEngine.seek(0);
      }
      setCurrentTime(0);
      return;
    }
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    void loadAndPlay(queue[prevIdx]);
  }, [currentTrack, loadAndPlay, queue]);

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    if (isPlaying) {
      if (activePlaybackSourceRef.current === "iframe") {
        youtubeIframeEngine.pause();
      } else {
        audioEngine.pause();
      }
      setIsPlaying(false);
    } else {
      if (activePlaybackSourceRef.current === "iframe") {
        youtubeIframeEngine.play();
        setIsPlaying(true);
        return;
      }
      if (!audioEngine.element.src) {
        void loadAndPlay(currentTrack, false);
        return;
      }
      audioEngine
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [currentTrack, isPlaying, loadAndPlay]);

  const seek = useCallback((seconds: number) => {
    if (activePlaybackSourceRef.current === "iframe") {
      youtubeIframeEngine.seek(seconds);
    } else {
      audioEngine.seek(seconds);
    }
    setCurrentTime(seconds);
  }, []);

  // Wire YouTube IFrame fallback events to React state (no double audio with <audio>)
  useEffect(() => {
    youtubeIframeEngine.subscribe({
      onTimeUpdate: (time, total) => {
        if (activePlaybackSourceRef.current !== "iframe") return;
        const track = currentTrackRef.current;
        const catDur = track?.duration || 0;
        const safeTotal = resolveSafeDuration(total, catDur);
        setCurrentTime(Math.min(time, safeTotal > 0 ? safeTotal : time));
        if (safeTotal > 0) {
          setDuration(safeTotal);
          audioEngine.setMediaPositionState(safeTotal, Math.min(time, safeTotal));
        }
        // Auto-advance past inflated/silent tails when stream is much longer than real track duration
        if (
          track &&
          catDur > 30 &&
          Number.isFinite(total) &&
          total > catDur + 25 &&
          time >= catDur + 2 &&
          cappedEndTrackIdRef.current !== track.id
        ) {
          cappedEndTrackIdRef.current = track.id;
          if (sleepTimer.mode === "end-of-track") {
            youtubeIframeEngine.stop();
            setIsPlaying(false);
            setSleepTimerState({ mode: "off", endsAt: null });
            showToast(settings.language === "id" ? "Sleep timer selesai" : "Sleep timer finished");
          } else if (repeat === "one") {
            cappedEndTrackIdRef.current = null;
            youtubeIframeEngine.seek(0);
            youtubeIframeEngine.play();
          } else if (settings.autoplay) {
            playNext();
          } else {
            youtubeIframeEngine.stop();
            setIsPlaying(false);
          }
        }
      },
      onPlay: () => {
        if (activePlaybackSourceRef.current !== "iframe") return;
        autoSkipCountRef.current = 0;
        audioEngine.pause();
        setIsPlaying(true);
        audioEngine.setMediaPlaybackState("playing");
      },
      onPause: () => {
        if (activePlaybackSourceRef.current !== "iframe") return;
        setIsPlaying(false);
        audioEngine.setMediaPlaybackState("paused");
      },
      onEnded: () => {
        if (activePlaybackSourceRef.current !== "iframe") return;
        if (sleepTimerRef.current.mode === "end-of-track") {
          shouldAutoPlayRef.current = false;
          setIsPlaying(false);
          setSleepTimerState({ mode: "off", endsAt: null });
          showToast(settings.language === "id" ? "Sleep timer selesai" : "Sleep timer finished");
          return;
        }
        if (repeatRef.current === "one") {
          youtubeIframeEngine.seek(0);
          youtubeIframeEngine.play();
          return;
        }
        if (autoplayRef.current || repeatRef.current === "all") {
          playNextRef.current();
        } else {
          shouldAutoPlayRef.current = false;
          setIsPlaying(false);
        }
      },
      onError: () => {
        if (activePlaybackSourceRef.current !== "iframe") return;
        if (autoplayRef.current && autoSkipCountRef.current < 3 && queueRef.current.length > 1) {
          autoSkipCountRef.current += 1;
          showToast(
            settings.language === "id"
              ? `Lagu dilewati (${autoSkipCountRef.current}/3)...`
              : `Skipping track (${autoSkipCountRef.current}/3)...`
          );
          playNextRef.current();
          return;
        }
        autoSkipCountRef.current = 0;
        shouldAutoPlayRef.current = false;
        setIsPlaying(false);
        setStreamError(
          settings.language === "id"
            ? "Lagu ini belum bisa dimuat sekarang. Tekan Coba Lagi atau pilih lagu lain."
            : "This track could not be loaded right now. Tap Retry or pick another song."
        );
      },
    });
  }, [playNext, repeat, settings.autoplay, settings.language, showToast, sleepTimer.mode]);

  // Wire HTML5 audio element events to React state
  useEffect(() => {
    const el = audioEngine.element;
    const onTimeUpdate = () => {
      if (activePlaybackSourceRef.current !== "audio") return;
      const track = currentTrackRef.current;
      const catDur = track?.duration || 0;
      const safeTotal = resolveSafeDuration(el.duration, catDur);
      setCurrentTime(Math.min(el.currentTime, safeTotal > 0 ? safeTotal : el.currentTime));
      if (safeTotal > 0) {
        setDuration(safeTotal);
        audioEngine.setMediaPositionState(safeTotal, Math.min(el.currentTime, safeTotal));
      }
      // Auto-advance past inflated/silent tails when stream is much longer than real track duration
      if (
        track &&
        catDur > 30 &&
        Number.isFinite(el.duration) &&
        el.duration > catDur + 25 &&
        el.currentTime >= catDur + 2 &&
        cappedEndTrackIdRef.current !== track.id
      ) {
        cappedEndTrackIdRef.current = track.id;
        if (sleepTimer.mode === "end-of-track") {
          audioEngine.pause();
          setIsPlaying(false);
          setSleepTimerState({ mode: "off", endsAt: null });
          showToast(settings.language === "id" ? "Sleep timer selesai" : "Sleep timer finished");
        } else if (repeat === "one") {
          cappedEndTrackIdRef.current = null;
          audioEngine.seek(0);
          void audioEngine.play().catch(() => {});
        } else if (settings.autoplay) {
          playNext();
        } else {
          audioEngine.pause();
          setIsPlaying(false);
        }
      }
    };
    const onPlay = () => {
      if (activePlaybackSourceRef.current !== "audio") return;
      autoSkipCountRef.current = 0;
      youtubeIframeEngine.stop();
      setIsPlaying(true);
      audioEngine.setMediaPlaybackState("playing");
    };
    const onCanPlay = () => {
      if (activePlaybackSourceRef.current !== "audio") return;
      if (shouldAutoPlayRef.current && el.paused) {
        webAudioEnhancer.resume();
        void el.play().catch((err) => {
          if (err?.name !== "AbortError") {
            // ignore transient autoplay rejection
          }
        });
      }
    };
    const onPause = () => {
      if (activePlaybackSourceRef.current !== "audio") return;
      setIsPlaying(false);
      audioEngine.setMediaPlaybackState("paused");
    };
    const onEnded = () => {
      if (activePlaybackSourceRef.current !== "audio") return;
      if (sleepTimerRef.current.mode === "end-of-track") {
        shouldAutoPlayRef.current = false;
        setIsPlaying(false);
        setSleepTimerState({ mode: "off", endsAt: null });
        showToast(settings.language === "id" ? "Sleep timer selesai" : "Sleep timer finished");
        return;
      }
      if (repeatRef.current === "one") {
        el.currentTime = 0;
        webAudioEnhancer.resume();
        void el.play().catch(() => {});
        return;
      }
      if (autoplayRef.current || repeatRef.current === "all") {
        playNextRef.current();
      } else {
        shouldAutoPlayRef.current = false;
        setIsPlaying(false);
      }
    };
    const onError = () => {
      if (activePlaybackSourceRef.current !== "audio") return;
      if (autoplayRef.current && autoSkipCountRef.current < 3 && queueRef.current.length > 1) {
        autoSkipCountRef.current += 1;
        playNextRef.current();
      }
    };

    el.addEventListener("timeupdate", onTimeUpdate);
    el.addEventListener("canplay", onCanPlay);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    el.addEventListener("error", onError);
    return () => {
      el.removeEventListener("timeupdate", onTimeUpdate);
      el.removeEventListener("canplay", onCanPlay);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
    };
  }, [playNext, repeat, settings.autoplay, settings.language, showToast, sleepTimer.mode]);

  // Apply Style Concept (Minimal / Neo-Brutalism / Anime-Manga / Liquid Glass Cover)
  useEffect(() => {
    document.documentElement.dataset.styleConcept = settings.styleConcept || "minimal";
  }, [settings.styleConcept]);

  // Smart Up Next (Suggested): auto-refill queue to 18–22 relevant tracks when remaining < 6
  const refillingQueueRef = useRef(false);
  useEffect(() => {
    if (!currentTrack || !settings.autoplay || refillingQueueRef.current) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const remaining = idx === -1 ? queue.length : queue.length - idx - 1;
    if (remaining >= 6) return;

    refillingQueueRef.current = true;
    const recentIds = new Set(history.slice(0, 15).map((h) => h.track.id));
    const existingIds = new Set(queue.map((t) => t.id));
    existingIds.add(currentTrack.id);

    const poolPromises: Promise<Track[]>[] = [
      fetchCharts("id", 30).catch(() => []),
      fetchCharts("global", 20).catch(() => []),
    ];
    if (currentTrack.artistId) {
      poolPromises.push(
        fetchArtistDetail(currentTrack.artistId)
          .then((d) => d.topTracks || [])
          .catch(() => [])
      );
    }
    if (currentTrack.genre) {
      poolPromises.push(
        fetchGenreTracks(currentTrack.genre.toLowerCase().replace(/\s+/g, "-"), 20).catch(() => [])
      );
    }

    void Promise.all(poolPromises)
      .then((groups) => {
        const merged = groups.flat().filter((t) => {
          if (!t?.id) return false;
          // Filter out ultra-short (<60s) previews or overly long (>10 min) videos
          if (t.duration && (t.duration < 60 || t.duration > 600)) return false;
          return true;
        });
        const fresh = merged.filter((t) => !existingIds.has(t.id) && !recentIds.has(t.id));
        const fallback = fresh.length >= 6 ? fresh : merged.filter((t) => !existingIds.has(t.id));
        for (let i = fallback.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [fallback[i], fallback[j]] = [fallback[j], fallback[i]];
        }
        const toAdd = fallback.slice(0, Math.max(15, 22 - Math.max(0, remaining)));
        if (toAdd.length > 0) {
          setQueue((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...toAdd.filter((x) => !seen.has(x.id))];
          });
        }
      })
      .finally(() => {
        window.setTimeout(() => {
          refillingQueueRef.current = false;
        }, 4000);
      });
  }, [currentTrack?.id, history, queue, settings.autoplay]);

  // Silently prefetch adjacent tracks via frontend-only Piped/Invidious resolver.
  useEffect(() => {
    if (!currentTrack || queue.length < 2) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const nextTrack = queue[(idx + 1) % queue.length];
    const prevTrack = queue[(idx - 1 + queue.length) % queue.length];
    if (nextTrack && nextTrack.id !== currentTrack.id) {
      prefetchAudioSource(nextTrack, settings.streamQuality);
    }
    if (prevTrack && prevTrack.id !== currentTrack.id && prevTrack.id !== nextTrack?.id) {
      prefetchAudioSource(prevTrack, settings.streamQuality);
    }
  }, [currentTrack?.id, queue, settings.streamQuality]);

  // Aggressive audio preload for the next track once playback passes ~15% progress.
  const preloadedNextIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentTrack || queue.length < 2 || duration <= 0) return;
    if (currentTime / duration < 0.15) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const nextTrack = queue[(idx + 1) % queue.length];
    if (!nextTrack || nextTrack.id === currentTrack.id || preloadedNextIdRef.current === nextTrack.id) {
      return;
    }
    preloadedNextIdRef.current = nextTrack.id;
    resolveAudioSource(nextTrack, settings.streamQuality, {
      preferMp4: !audioEngine.canPlayWebmOpus(),
    })
      .then((res) => {
        if (res?.mode === "stream" && res.streamUrl) {
          audioEngine.preloadNext(res.streamUrl);
        }
      })
      .catch(() => {
        // Ignore background preload failures.
      });
  }, [currentTime, currentTrack, duration, queue, settings.streamQuality]);

  // Periodically check minute-based sleep timer
  useEffect(() => {
    if (sleepTimer.mode !== "minutes" || !sleepTimer.endsAt) return;
    const id = window.setInterval(() => {
      if (sleepTimer.endsAt && Date.now() >= sleepTimer.endsAt) {
        audioEngine.pause();
        youtubeIframeEngine.pause();
        setIsPlaying(false);
        setSleepTimerState({ mode: "off", endsAt: null });
        showToast(settings.language === "id" ? "Sleep timer menghentikan lagu" : "Sleep timer paused playback");
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [settings.language, showToast, sleepTimer]);

  // Sync Media Session API for lock screen & OS media controls
  useEffect(() => {
    audioEngine.updateMediaSession(currentTrack, {
      onPlay: () => {
        if (activePlaybackSourceRef.current === "iframe") {
          youtubeIframeEngine.play();
        } else {
          void audioEngine.play();
        }
        setIsPlaying(true);
        audioEngine.setMediaPlaybackState("playing");
      },
      onPause: () => {
        if (activePlaybackSourceRef.current === "iframe") {
          youtubeIframeEngine.pause();
        } else {
          audioEngine.pause();
        }
        setIsPlaying(false);
        audioEngine.setMediaPlaybackState("paused");
      },
      onPrev: playPrev,
      onNext: playNext,
      onSeek: seek,
    });
  }, [currentTrack, playNext, playPrev, seek]);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
    []
  );

  const addToQueueNext = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        const filtered = prev.filter((t) => t.id !== track.id);
        const idx = filtered.findIndex((t) => t.id === currentTrack?.id);
        if (idx === -1) return [track, ...filtered];
        return [...filtered.slice(0, idx + 1), track, ...filtered.slice(idx + 1)];
      });
      showToast(settings.language === "id" ? "Diputar berikutnya" : "Added to play next");
    },
    [currentTrack?.id, settings.language, showToast]
  );

  const addToQueueLast = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        const filtered = prev.filter((t) => t.id !== track.id);
        return [...filtered, track];
      });
      showToast(settings.language === "id" ? "Ditambahkan ke akhir antrean" : "Added to end of queue");
    },
    [settings.language, showToast]
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (toIndex < 0 || toIndex >= prev.length || fromIndex === toIndex) return prev;
      const next = [...prev];
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      return next;
    });
  }, []);

  const reorderQueue = useCallback((newQueue: Track[]) => {
    setQueue(newQueue);
  }, []);

  // Sync Web Audio API clarity enhancer (CD Lossless / Hi-Res Lossless)
  useEffect(() => {
    const enabled = settings.audioEnhancementEnabled !== false;
    if (!enabled) {
      webAudioEnhancer.setMode("flat");
      return;
    }
    if (settings.streamQuality === "hi_res" || settings.streamQuality === "atmos") {
      webAudioEnhancer.attach(audioEngine.element);
      webAudioEnhancer.setMode("hi_res");
    } else if (settings.streamQuality === "cd") {
      webAudioEnhancer.attach(audioEngine.element);
      webAudioEnhancer.setMode("cd");
    } else {
      webAudioEnhancer.setMode("flat");
    }
  }, [settings.audioEnhancementEnabled, settings.streamQuality]);

  const setSleepTimer = useCallback(
    (mode: "off" | "end-of-track" | number) => {
      if (mode === "off") {
        setSleepTimerState({ mode: "off", endsAt: null });
        showToast(settings.language === "id" ? "Sleep timer mati" : "Sleep timer off");
      } else if (mode === "end-of-track") {
        setSleepTimerState({ mode: "end-of-track", endsAt: null });
        showToast(settings.language === "id" ? "Berhenti di akhir lagu" : "Stops at end of track");
      } else {
        setSleepTimerState({ mode: "minutes", endsAt: Date.now() + mode * 60 * 1000 });
        showToast(settings.language === "id" ? `Sleep timer ${mode} menit` : `Sleep timer set to ${mode}m`);
      }
    },
    [settings.language, showToast]
  );

  const isLiked = useCallback((trackId: string) => likes.some((t) => t.id === trackId), [likes]);

  const toggleLike = useCallback(
    (track: Track) => {
      setLikes((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        if (exists) {
          showToast(settings.language === "id" ? "Dihapus dari Disukai" : "Removed from Liked Songs");
          return prev.filter((t) => t.id !== track.id);
        }
        showToast(settings.language === "id" ? "Disimpan ke Disukai" : "Saved to Liked Songs");
        return [track, ...prev];
      });
    },
    [settings.language, showToast]
  );

  const createPlaylist = useCallback(
    (name: string, description = "") => {
      const created: Playlist = {
        id: `pl_${Date.now()}`,
        name: name.trim(),
        description: description.trim(),
        tracks: [],
        createdAt: new Date().toISOString(),
        isCustom: true,
        coverColor: "#4A6B5D",
      };
      setPlaylists((prev) => [created, ...prev]);
      showToast(settings.language === "id" ? "Playlist dibuat" : "Playlist created");
      return created;
    },
    [settings.language, showToast]
  );

  const savePublicPlaylist = useCallback(
    (incoming: {
      id: string;
      title: string;
      creator: string;
      description: string;
      cover: string;
      tracks: Track[];
    }) => {
      setPlaylists((prev) => {
        const exists = prev.some((p) => p.id === incoming.id);
        if (exists) {
          showToast(settings.language === "id" ? "Dihapus dari Pustaka" : "Removed from Library");
          return prev.filter((p) => p.id !== incoming.id);
        }
        showToast(settings.language === "id" ? "Playlist disimpan ke Pustaka" : "Playlist saved to Library");
        const saved: Playlist = {
          id: incoming.id,
          name: incoming.title,
          description: incoming.description,
          tracks: incoming.tracks,
          createdAt: new Date().toISOString(),
          isCustom: false,
          isSaved: true,
          ownerName: incoming.creator,
          coverUrl: incoming.cover,
        };
        return [saved, ...prev];
      });
    },
    [settings.language, showToast]
  );

  const duplicatePlaylist = useCallback(
    (incoming: { title: string; description: string; cover: string; tracks: Track[] }) => {
      const copy: Playlist = {
        id: `pl_${Date.now()}`,
        name: `${incoming.title} (Salinan)`,
        description: incoming.description,
        tracks: [...incoming.tracks],
        createdAt: new Date().toISOString(),
        isCustom: true,
        coverUrl: incoming.cover,
        coverColor: "#4A6B5D",
      };
      setPlaylists((prev) => [copy, ...prev]);
      showToast(settings.language === "id" ? "Didupikasi ke Playlist Saya" : "Duplicated to My Playlists");
      return copy;
    },
    [settings.language, showToast]
  );

  const updatePlaylist = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          Playlist,
          "name" | "description" | "coverDataUrl" | "coverColor" | "bannerDataUrl" | "bannerColor" | "pinned" | "tracks"
        >
      >
    ) => {
      setPlaylists((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      showToast(settings.language === "id" ? "Playlist diperbarui" : "Playlist updated");
    },
    [settings.language, showToast]
  );

  const togglePinPlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const nextPinned = !p.pinned;
          showToast(
            nextPinned
              ? settings.language === "id"
                ? "Playlist disematkan"
                : "Playlist pinned"
              : settings.language === "id"
                ? "Sematan playlist dilepas"
                : "Playlist unpinned"
          );
          return { ...p, pinned: nextPinned };
        })
      );
    },
    [settings.language, showToast]
  );

  const isAlbumSaved = useCallback(
    (albumId: string) => savedAlbums.some((a) => a.id === albumId),
    [savedAlbums]
  );

  const toggleSaveAlbum = useCallback(
    (album: SavedAlbumItem) => {
      setSavedAlbums((prev) => {
        const exists = prev.some((a) => a.id === album.id);
        showToast(
          exists
            ? settings.language === "id"
              ? "Album dihapus dari Pustaka"
              : "Album removed from Library"
            : settings.language === "id"
              ? "Album disimpan ke Pustaka"
              : "Album saved to Library"
        );
        return exists ? prev.filter((a) => a.id !== album.id) : [album, ...prev];
      });
    },
    [settings.language, showToast]
  );

  const isArtistSaved = useCallback(
    (artistId: string) => savedArtists.some((a) => a.id === artistId),
    [savedArtists]
  );

  const toggleSaveArtist = useCallback(
    (artist: SavedArtistItem) => {
      setSavedArtists((prev) => {
        const exists = prev.some((a) => a.id === artist.id);
        showToast(
          exists
            ? settings.language === "id"
              ? "Artis dihapus dari Pustaka"
              : "Artist removed from Library"
            : settings.language === "id"
              ? "Artis disimpan ke Pustaka"
              : "Artist saved to Library"
        );
        return exists ? prev.filter((a) => a.id !== artist.id) : [artist, ...prev];
      });
    },
    [settings.language, showToast]
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      showToast(settings.language === "id" ? "Playlist dihapus" : "Playlist deleted");
    },
    [settings.language, showToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          if (p.tracks.some((t) => t.id === track.id)) return p;
          return { ...p, tracks: [track, ...p.tracks] };
        })
      );
      showToast(settings.language === "id" ? "Ditambahkan ke playlist" : "Added to playlist");
    },
    [settings.language, showToast]
  );

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId ? { ...p, tracks: p.tracks.filter((t) => t.id !== trackId) } : p
      )
    );
  }, []);

  const addSearchHistory = useCallback((query: string) => {
    const clean = query.trim();
    if (!clean) return;
    setSearchHistory((prev) => [clean, ...prev.filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 12));
  }, []);

  const removeSearchHistoryItem = useCallback((query: string) => {
    setSearchHistory((prev) => prev.filter((q) => q !== query));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
    storage.clearSearchHistory();
    showToast(settings.language === "id" ? "Riwayat pencarian dibersihkan" : "Search history cleared");
  }, [settings.language, showToast]);

  const removeHistoryItem = useCallback((playedAt: string) => {
    setHistory((prev) => prev.filter((h) => h.playedAt !== playedAt));
  }, []);

  const clearPlayHistory = useCallback(() => {
    setHistory([]);
    showToast(settings.language === "id" ? "Riwayat putar dihapus" : "Listening history cleared");
  }, [settings.language, showToast]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const loginWithProvider = useCallback(
    (provider: AuthProvider) => {
      const label = provider === "google" ? "Google" : "Spotify";
      const session: AuthSession = {
        provider,
        name: profile.name || `Pengguna ${label}`,
        email: profile.email || `${provider}@melodra.local`,
        connectedAt: new Date().toISOString(),
      };
      setAuthSession(session);
      showToast(
        settings.language === "id"
          ? `Terhubung dengan ${label}`
          : `Connected with ${label}`
      );
    },
    [profile.email, profile.name, settings.language, showToast]
  );

  const logoutAccount = useCallback(() => {
    setAuthSession(null);
    showToast(settings.language === "id" ? "Berhasil logout" : "Logged out");
  }, [settings.language, showToast]);

  const resetLocalSession = useCallback(() => {
    audioEngine.pause();
    setIsPlaying(false);
    setCurrentTrack(null);
    setQueue([]);
    storage.clearAllUserData();
    setSettings(storage.getSettings());
    setProfile(storage.getProfile());
    setAuthSession(null);
    setLikes([]);
    setPlaylists([]);
    setHistory([]);
    setSearchHistory([]);
    showToast("Sesi direset");
  }, [showToast]);

  const value = useMemo<MelodraContextValue>(
    () => ({
      currentTrack,
      queue,
      isPlaying,
      isLoadingStream,
      activeEngine,
      streamError,
      currentTime,
      duration,
      shuffle,
      repeat,
      lyrics,
      isLoadingLyrics,
      sleepTimer,
      likes,
      savedAlbums,
      savedArtists,
      playlists,
      history,
      searchHistory,
      profile,
      authSession,
      settings,
      toast,
      showToast,
      playTrack,
      playTrackWithSmartQueue,
      togglePlay,
      seek,
      playNext,
      playPrev,
      toggleShuffle,
      cycleRepeat,
      addToQueueNext,
      addToQueueLast,
      removeFromQueue,
      moveQueueItem,
      reorderQueue,
      setSleepTimer,
      isLiked,
      toggleLike,
      isAlbumSaved,
      toggleSaveAlbum,
      isArtistSaved,
      toggleSaveArtist,
      createPlaylist,
      savePublicPlaylist,
      duplicatePlaylist,
      updatePlaylist,
      togglePinPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      addSearchHistory,
      removeSearchHistoryItem,
      clearSearchHistory,
      removeHistoryItem,
      clearPlayHistory,
      updateSettings,
      updateProfile,
      loginWithProvider,
      logoutAccount,
      resetLocalSession,
    }),
    [
      addSearchHistory,
      addToQueueLast,
      addToQueueNext,
      addTrackToPlaylist,
      clearPlayHistory,
      clearSearchHistory,
      createPlaylist,
      currentTime,
      currentTrack,
      cycleRepeat,
      deletePlaylist,
      duplicatePlaylist,
      duration,
      history,
      isAlbumSaved,
      isArtistSaved,
      isLiked,
      isLoadingLyrics,
      isLoadingStream,
      isPlaying,
      likes,
      savedAlbums,
      savedArtists,
      lyrics,
      moveQueueItem,
      reorderQueue,
      playNext,
      playPrev,
      playTrack,
      playTrackWithSmartQueue,
      playlists,
      authSession,
      profile,
      queue,
      loginWithProvider,
      logoutAccount,
      removeFromQueue,
      removeHistoryItem,
      removeSearchHistoryItem,
      removeTrackFromPlaylist,
      repeat,
      resetLocalSession,
      savePublicPlaylist,
      searchHistory,
      seek,
      setSleepTimer,
      settings,
      showToast,
      shuffle,
      sleepTimer,
      streamError,
      toast,
      toggleLike,
      toggleSaveAlbum,
      toggleSaveArtist,
      togglePlay,
      togglePinPlaylist,
      toggleShuffle,
      updatePlaylist,
      updateProfile,
      updateSettings,
    ]
  );

  return <MelodraContext.Provider value={value}>{children}</MelodraContext.Provider>;
};

export function useMelodra(): MelodraContextValue {
  const ctx = useContext(MelodraContext);
  if (!ctx) throw new Error("useMelodra must be used within MelodraProvider");
  return ctx;
}
