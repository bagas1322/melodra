import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchArtistDetail,
  fetchAudioStream,
  fetchCharts,
  fetchGenreTracks,
  fetchLyrics,
  prefetchAudioStream,
} from "../services/api";
import { audioEngine } from "../services/audioEngine";
import { storage } from "../services/storage";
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
  setSleepTimer: (mode: "off" | "end-of-track" | number) => void;

  // Library actions
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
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
    patch: Partial<Pick<Playlist, "name" | "description" | "coverDataUrl" | "coverColor">>
  ) => void;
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
  const [settings, setSettings] = useState<AppSettings>(() => storage.getSettings());
  const [profile, setProfile] = useState<UserProfile>(() => storage.getProfile());
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => storage.getAuth());
  const [likes, setLikes] = useState<Track[]>(() => storage.getLikes());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => storage.getPlaylists());
  const [history, setHistory] = useState<PlayHistoryEntry[]>(() => storage.getHistory());
  const [searchHistory, setSearchHistory] = useState<string[]>(() => storage.getSearchHistory());

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingStream, setIsLoadingStream] = useState(false);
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
  const lastRecordedTrackIdRef = useRef<string | null>(null);
  const listenedSecondsRef = useRef(0);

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
    root.setAttribute("data-accent", settings.accent);
    root.setAttribute("data-font", settings.font);
    root.setAttribute("data-scale", settings.textScale);
    root.setAttribute("lang", settings.language);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const color =
        settings.theme === "warm-paper"
          ? "#F5F2EB"
          : settings.theme === "pure-mist"
            ? "#F4F5F7"
            : settings.theme === "matte-charcoal"
              ? "#141517"
              : "#111110";
      metaTheme.setAttribute("content", color);
    }
    storage.setSettings(settings);
  }, [settings]);

  useEffect(() => storage.setProfile(profile), [profile]);
  useEffect(() => storage.setAuth(authSession), [authSession]);
  useEffect(() => storage.setLikes(likes), [likes]);
  useEffect(() => storage.setPlaylists(playlists), [playlists]);
  useEffect(() => storage.setHistory(history), [history]);
  useEffect(() => storage.setSearchHistory(searchHistory), [searchHistory]);

  const recordHistory = useCallback((track: Track, seconds: number) => {
    setHistory((prev) => [
      { track, playedAt: new Date().toISOString(), secondsListened: Math.max(1, Math.round(seconds)) },
      ...prev,
    ]);
  }, []);

  const loadAndPlay = useCallback(
    async (track: Track, shouldRecord = true) => {
      const reqId = ++playRequestIdRef.current;
      setCurrentTrack(track);
      setStreamError(null);
      setIsLoadingStream(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setLyrics(null);
      setIsLoadingLyrics(true);

      fetchLyrics(track)
        .then((res) => {
          if (playRequestIdRef.current === reqId) setLyrics(res);
        })
        .catch(() => {
          if (playRequestIdRef.current === reqId) setLyrics({ synced: false, lines: [], plain: "" });
        })
        .finally(() => {
          if (playRequestIdRef.current === reqId) setIsLoadingLyrics(false);
        });

      const tryLoad = async (
        qualityOverride?: "m4a" | "mp4" | "preview",
        fresh = false
      ): Promise<void> => {
        const defaultQuality = audioEngine.canPlayWebmOpus()
          ? settings.streamQuality
          : "m4a";
        const { streamUrl, meta } = await fetchAudioStream(
          track,
          qualityOverride || defaultQuality,
          fresh
        );
        if (playRequestIdRef.current !== reqId) return;
        if (meta.duration && !track.duration) {
          setDuration(meta.duration);
        }
        if (meta.isPreview) {
          showToast(
            settings.language === "id"
              ? "Stream penuh sedang dibatasi, memutar preview sementara"
              : "Full stream unavailable, playing preview fallback"
          );
        } else if (
          (settings.streamQuality === "atmos" ||
            settings.streamQuality === "hi_res" ||
            settings.streamQuality === "cd") &&
          meta.abr > 0
        ) {
          showToast(
            settings.language === "id"
              ? `Sumber menyediakan ~${Math.round(meta.abr)} kbps (fallback otomatis)`
              : `Source provides ~${Math.round(meta.abr)} kbps (auto fallback)`
          );
        }
        await audioEngine.load(streamUrl, true, settings.crossfadeSeconds);
        if (playRequestIdRef.current !== reqId) return;
        setIsPlaying(true);
        if (shouldRecord && lastRecordedTrackIdRef.current !== `${track.id}-${Date.now()}`) {
          lastRecordedTrackIdRef.current = `${track.id}-${Date.now()}`;
          listenedSecondsRef.current = 0;
          recordHistory(track, Math.min(30, track.duration || meta.duration || 30));
        }
      };

      const attempts: Array<{ quality?: "m4a" | "mp4" | "preview"; fresh: boolean }> = [
        { fresh: false },
        { quality: "m4a", fresh: true },
        { quality: "mp4", fresh: true },
        { quality: "preview", fresh: true },
      ];

      let loaded = false;
      let lastErr: unknown = null;
      for (const attempt of attempts) {
        if (playRequestIdRef.current !== reqId) return;
        try {
          await tryLoad(attempt.quality, attempt.fresh);
          loaded = true;
          break;
        } catch (err) {
          lastErr = err;
          console.warn(
            `[Melodra stream retry ${attempt.quality || "default"} fresh=${attempt.fresh}]`,
            err
          );
        }
      }

      try {
        if (!loaded && playRequestIdRef.current === reqId) {
          const reason = lastErr instanceof Error ? lastErr.message : String(lastErr || "");
          console.error("[Melodra stream error]", reason);
          setIsPlaying(false);
          setStreamError(
            settings.language === "id"
              ? "Audio lagu ini sedang tidak tersedia. Coba putar ulang atau pilih lagu lain."
              : "This track's audio is currently unavailable. Please retry or pick another song."
          );
        }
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
    if (!currentTrack && queue.length > 0) {
      void loadAndPlay(queue[0]);
      return;
    }
    if (queue.length === 0) return;

    if (repeat === "one" && currentTrack) {
      audioEngine.seek(0);
      void audioEngine.play();
      return;
    }

    if (shuffle && queue.length > 1) {
      const candidates = queue.filter((t) => t.id !== currentTrack?.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) void loadAndPlay(next);
      return;
    }

    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    if (idx === -1) {
      void loadAndPlay(queue[0]);
      return;
    }
    if (idx + 1 < queue.length) {
      void loadAndPlay(queue[idx + 1]);
    } else if (repeat === "all") {
      void loadAndPlay(queue[0]);
    } else {
      setIsPlaying(false);
    }
  }, [currentTrack, loadAndPlay, queue, repeat, shuffle]);

  const playPrev = useCallback(() => {
    if (audioEngine.element.currentTime > 3) {
      audioEngine.seek(0);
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
      audioEngine.pause();
      setIsPlaying(false);
    } else {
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
    audioEngine.seek(seconds);
    setCurrentTime(seconds);
  }, []);

  // Wire HTML5 audio element events to React state
  useEffect(() => {
    const el = audioEngine.element;
    const onTimeUpdate = () => {
      setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (sleepTimer.mode === "end-of-track") {
        setIsPlaying(false);
        setSleepTimerState({ mode: "off", endsAt: null });
        showToast(settings.language === "id" ? "Sleep timer selesai" : "Sleep timer finished");
        return;
      }
      if (repeat === "one") {
        el.currentTime = 0;
        void el.play();
        return;
      }
      if (settings.autoplay) {
        playNext();
      } else {
        setIsPlaying(false);
      }
    };

    el.addEventListener("timeupdate", onTimeUpdate);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    return () => {
      el.removeEventListener("timeupdate", onTimeUpdate);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
    };
  }, [playNext, repeat, settings.autoplay, settings.language, showToast, sleepTimer.mode]);

  // Silently prefetch adjacent tracks so Next/Previous start without waiting for yt-dlp.
  useEffect(() => {
    if (!currentTrack || queue.length < 2) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const nextTrack = queue[(idx + 1) % queue.length];
    const prevTrack = queue[(idx - 1 + queue.length) % queue.length];
    if (nextTrack && nextTrack.id !== currentTrack.id) {
      prefetchAudioStream(nextTrack, settings.streamQuality);
    }
    if (prevTrack && prevTrack.id !== currentTrack.id && prevTrack.id !== nextTrack?.id) {
      prefetchAudioStream(prevTrack, settings.streamQuality);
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
    fetchAudioStream(nextTrack, settings.streamQuality)
      .then(({ streamUrl }) => audioEngine.preloadNext(streamUrl))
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
        void audioEngine.play();
        setIsPlaying(true);
      },
      onPause: () => {
        audioEngine.pause();
        setIsPlaying(false);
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
      patch: Partial<Pick<Playlist, "name" | "description" | "coverDataUrl" | "coverColor">>
    ) => {
      setPlaylists((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      showToast(settings.language === "id" ? "Playlist diperbarui" : "Playlist updated");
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
      streamError,
      currentTime,
      duration,
      shuffle,
      repeat,
      lyrics,
      isLoadingLyrics,
      sleepTimer,
      likes,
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
      setSleepTimer,
      isLiked,
      toggleLike,
      createPlaylist,
      savePublicPlaylist,
      duplicatePlaylist,
      updatePlaylist,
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
      isLiked,
      isLoadingLyrics,
      isLoadingStream,
      isPlaying,
      likes,
      lyrics,
      moveQueueItem,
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
      togglePlay,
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
