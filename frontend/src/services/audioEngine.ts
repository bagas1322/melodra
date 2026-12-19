import { Track } from "../types/music";

class AudioEngine {
  private audio: HTMLAudioElement;
  private preloadAudio: HTMLAudioElement;
  private preloadedUrl: string | null = null;
  private fadeTimer: number | null = null;

  constructor() {
    this.audio = document.createElement("audio");
    this.audio.preload = "auto";
    this.audio.crossOrigin = "anonymous";
    this.audio.setAttribute("playsinline", "true");
    this.audio.setAttribute("webkit-playsinline", "true");
    this.audio.setAttribute("aria-hidden", "true");
    this.audio.className = "fixed w-0 h-0 opacity-0 pointer-events-none -bottom-10 -left-10";
    if (typeof document !== "undefined" && document.body) {
      document.body.appendChild(this.audio);
    }
    this.preloadAudio = new Audio();
    this.preloadAudio.preload = "auto";
    this.preloadAudio.muted = true;
  }

  get element(): HTMLAudioElement {
    return this.audio;
  }

  canPlayWebmOpus(): boolean {
    const res = this.audio.canPlayType('audio/webm; codecs="opus"');
    return res === "probably" || res === "maybe";
  }

  preloadNext(url: string): void {
    if (!url || this.preloadedUrl === url) return;
    this.preloadedUrl = url;
    this.preloadAudio.src = url;
    this.preloadAudio.load();
  }

  load(url: string, autoplay = true, crossfadeSeconds = 0): Promise<void> {
    if (this.fadeTimer) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    this.audio.pause();
    this.audio.src = url;
    this.audio.load();
    if (!autoplay) return Promise.resolve();

    const startPlayback = (): Promise<void> => {
      if (crossfadeSeconds > 0) {
        this.audio.volume = 0.05;
        return this.audio.play().then(() => {
          const steps = 16;
          const intervalMs = Math.max(40, (crossfadeSeconds * 1000) / steps);
          let step = 0;
          this.fadeTimer = window.setInterval(() => {
            step += 1;
            this.audio.volume = Math.min(1, step / steps);
            if (step >= steps && this.fadeTimer) {
              window.clearInterval(this.fadeTimer);
              this.fadeTimer = null;
            }
          }, intervalMs);
        });
      }
      this.audio.volume = 1;
      return this.audio.play();
    };

    return startPlayback();
  }

  play(): Promise<void> {
    return this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  seek(time: number): void {
    if (Number.isFinite(time) && time >= 0) {
      this.audio.currentTime = time;
    }
  }

  async setSinkId(deviceId: string): Promise<boolean> {
    const el = this.audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
    if (typeof el.setSinkId !== "function") return false;
    try {
      await el.setSinkId(deviceId);
      return true;
    } catch {
      return false;
    }
  }

  updateMediaSession(
    track: Track | null,
    handlers: {
      onPlay: () => void;
      onPause: () => void;
      onPrev: () => void;
      onNext: () => void;
      onSeek?: (time: number) => void;
    }
  ): void {
    if (!("mediaSession" in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork: track.cover
        ? [
            { src: track.cover, sizes: "96x96", type: "image/jpeg" },
            { src: track.cover, sizes: "256x256", type: "image/jpeg" },
            { src: track.cover, sizes: "512x512", type: "image/jpeg" },
          ]
        : [],
    });

    const safeSet = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, fn);
      } catch {
        // Some browsers do not implement every Media Session action.
      }
    };

    safeSet("play", handlers.onPlay);
    safeSet("pause", handlers.onPause);
    safeSet("previoustrack", handlers.onPrev);
    safeSet("nexttrack", handlers.onNext);
    if (handlers.onSeek) {
      safeSet("seekto", (details) => {
        if (typeof details.seekTime === "number") {
          handlers.onSeek?.(details.seekTime);
        }
      });
      safeSet("seekbackward", (details) => {
        const offset = details.seekOffset || 10;
        const base = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
        handlers.onSeek?.(Math.max(0, base - offset));
      });
      safeSet("seekforward", (details) => {
        const offset = details.seekOffset || 10;
        const base = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
        const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : base + offset;
        handlers.onSeek?.(Math.min(dur, base + offset));
      });
    }
  }

  setMediaPlaybackState(state: "playing" | "paused" | "none"): void {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore unsupported browsers.
    }
  }

  setMediaPositionState(duration: number, position: number): void {
    if (!("mediaSession" in navigator) || typeof navigator.mediaSession.setPositionState !== "function") {
      return;
    }
    if (!Number.isFinite(duration) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.max(0, Math.min(duration, position)),
      });
    } catch {
      // Ignore invalid position state.
    }
  }
}

export const audioEngine = new AudioEngine();
