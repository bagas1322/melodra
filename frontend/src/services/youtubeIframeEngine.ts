type YTPlayerState = -1 | 0 | 1 | 2 | 3 | 5;

interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number } | string) => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number } | string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => YTPlayerState;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: YTPlayerState }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YouTubeIframeCallbacks {
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: (code: number) => void;
}

const CONTAINER_ID = "melodra-yt-fallback-player";

class YouTubeIframeEngine {
  private player: YTPlayerInstance | null = null;
  private readyPromise: Promise<YTPlayerInstance> | null = null;
  private apiLoadPromise: Promise<void> | null = null;
  private pollTimer: number | null = null;
  private active = false;
  private callbacks: YouTubeIframeCallbacks = {};
  private pendingVolume = 100;

  get isActive(): boolean {
    return this.active;
  }

  get containerId(): string {
    return CONTAINER_ID;
  }

  subscribe(callbacks: YouTubeIframeCallbacks): void {
    this.callbacks = callbacks;
  }

  private loadApi(): Promise<void> {
    if (window.YT?.Player) return Promise.resolve();
    if (this.apiLoadPromise) return this.apiLoadPromise;

    this.apiLoadPromise = new Promise<void>((resolve, reject) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        resolve();
      };

      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      if (existing) return;

      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        this.apiLoadPromise = null;
        reject(new Error("Gagal memuat YouTube IFrame API."));
      };
      document.head.appendChild(script);
    });

    return this.apiLoadPromise;
  }

  private ensurePlayer(): Promise<YTPlayerInstance> {
    if (this.player) return Promise.resolve(this.player);
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise<YTPlayerInstance>((resolve, reject) => {
      void this.loadApi()
        .then(() => {
          const YT = window.YT;
          if (!YT?.Player) {
            this.readyPromise = null;
            reject(new Error("YouTube IFrame API tidak tersedia."));
            return;
          }

          let host = document.getElementById(CONTAINER_ID);
          if (!host) {
            host = document.createElement("div");
            host.id = CONTAINER_ID;
            host.className = "w-0 h-0 opacity-0 pointer-events-none fixed -bottom-10 -left-10 overflow-hidden";
            document.body.appendChild(host);
          }

          const instance = new YT.Player(host, {
            height: 1,
            width: 1,
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              enablejsapi: 1,
              fs: 0,
              iv_load_policy: 3,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: () => {
                this.player = instance;
                instance.setVolume(this.pendingVolume);
                resolve(instance);
              },
              onStateChange: (event) => {
                if (!this.active) return;
                const state = event.data;
                if (state === 1) {
                  this.startPolling();
                  this.callbacks.onPlay?.();
                } else if (state === 2) {
                  this.stopPolling();
                  this.callbacks.onPause?.();
                } else if (state === 0) {
                  this.stopPolling();
                  this.callbacks.onEnded?.();
                }
              },
              onError: (event) => {
                if (!this.active) return;
                this.stopPolling();
                this.callbacks.onError?.(event.data);
              },
            },
          });
        })
        .catch((err) => {
          this.readyPromise = null;
          reject(err);
        });
    });

    return this.readyPromise;
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollTimer = window.setInterval(() => {
      if (!this.active || !this.player) return;
      try {
        const current = this.player.getCurrentTime() || 0;
        const total = this.player.getDuration() || 0;
        this.callbacks.onTimeUpdate?.(current, total);
      } catch {
        // Ignore transient player state reads.
      }
    }, 300);
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async load(videoId: string, autoplay = true): Promise<void> {
    if (!videoId) throw new Error("videoId kosong.");
    const player = await this.ensurePlayer();
    this.active = true;
    player.setVolume(this.pendingVolume);
    if (autoplay) {
      player.loadVideoById({ videoId, startSeconds: 0 });
      this.startPolling();
    } else {
      player.cueVideoById({ videoId, startSeconds: 0 });
    }
  }

  play(): void {
    if (!this.player) return;
    this.active = true;
    this.player.playVideo();
    this.startPolling();
  }

  pause(): void {
    this.stopPolling();
    this.player?.pauseVideo();
  }

  stop(): void {
    this.active = false;
    this.stopPolling();
    try {
      this.player?.stopVideo();
    } catch {
      // Ignore if player is not yet initialized.
    }
  }

  seek(seconds: number): void {
    if (!this.player || !Number.isFinite(seconds) || seconds < 0) return;
    this.player.seekTo(seconds, true);
  }

  setVolume(volume01: number): void {
    const pct = Math.max(0, Math.min(100, Math.round(volume01 * 100)));
    this.pendingVolume = pct;
    try {
      this.player?.setVolume(pct);
    } catch {
      // Applied onReady.
    }
  }

  getCurrentTime(): number {
    try {
      return this.active && this.player ? this.player.getCurrentTime() || 0 : 0;
    } catch {
      return 0;
    }
  }

  getDuration(): number {
    try {
      return this.active && this.player ? this.player.getDuration() || 0 : 0;
    } catch {
      return 0;
    }
  }
}

export const youtubeIframeEngine = new YouTubeIframeEngine();
