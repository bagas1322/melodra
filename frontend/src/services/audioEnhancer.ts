export type EnhancementMode = "flat" | "cd" | "hi_res";
export type ReverbPreset =
  | "off"
  | "room"
  | "studio"
  | "bathroom"
  | "plate"
  | "hall"
  | "cathedral"
  | "stadium";

export interface AudioLabSettings {
  reverbPreset: ReverbPreset;
  mix: number; // 0..100
  roomSize: number; // 0..100
  damping: number; // 0..100
  wet: number; // 0..100
  bassBoost: number; // 0..12 dB
  subPunch: number; // 0..12 dB
}

export const DEFAULT_AUDIO_LAB: AudioLabSettings = {
  reverbPreset: "off",
  mix: 28,
  roomSize: 55,
  damping: 40,
  wet: 32,
  bassBoost: 0,
  subPunch: 0,
};

export const REVERB_PRESET_PARAMS: Record<
  ReverbPreset,
  { duration: number; decay: number; stereoSpread: number; defaultMix: number; defaultRoom: number; defaultDamping: number; defaultWet: number }
> = {
  off: { duration: 0.1, decay: 1, stereoSpread: 0, defaultMix: 0, defaultRoom: 0, defaultDamping: 50, defaultWet: 0 },
  room: { duration: 0.45, decay: 3.1, stereoSpread: 0.55, defaultMix: 22, defaultRoom: 28, defaultDamping: 58, defaultWet: 34 },
  studio: { duration: 0.65, decay: 3.4, stereoSpread: 0.65, defaultMix: 26, defaultRoom: 36, defaultDamping: 64, defaultWet: 36 },
  bathroom: { duration: 0.85, decay: 2.2, stereoSpread: 0.78, defaultMix: 38, defaultRoom: 46, defaultDamping: 18, defaultWet: 48 },
  plate: { duration: 1.4, decay: 2.6, stereoSpread: 0.85, defaultMix: 34, defaultRoom: 58, defaultDamping: 42, defaultWet: 45 },
  hall: { duration: 2.2, decay: 2.2, stereoSpread: 0.92, defaultMix: 42, defaultRoom: 74, defaultDamping: 36, defaultWet: 55 },
  cathedral: { duration: 3.4, decay: 1.85, stereoSpread: 0.96, defaultMix: 48, defaultRoom: 90, defaultDamping: 28, defaultWet: 62 },
  stadium: { duration: 4.2, decay: 1.65, stereoSpread: 1.0, defaultMix: 52, defaultRoom: 98, defaultDamping: 30, defaultWet: 68 },
};

const STORAGE_KEY = "melodra_audio_lab_v1";

/**
 * Real-Time Singleton Web Audio Engine:
 * sourceNode -> subPunchFilter (peaking 62Hz Q=1.2) -> bassBoostFilter (lowshelf 95Hz)
 *   -> [PARALLEL: dryGain & convolverNode -> dampingFilter (lowpass 16kHz..1.8kHz) -> wetGain]
 *   -> masterGain -> compressorLimiter (threshold -2, knee 6, ratio 12, attack 0.003, release 0.15)
 *   -> analyser -> audioCtx.destination
 */
class WebAudioEnhancer {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private subNode: BiquadFilterNode | null = null;
  private bassNode: BiquadFilterNode | null = null;
  private trebleNode: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private dampFilter: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private attachedEl: HTMLAudioElement | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private mode: EnhancementMode = "flat";
  private lab: AudioLabSettings = { ...DEFAULT_AUDIO_LAB };
  private irDebounceTimer: number | null = null;
  private disabledForCors = false;

  constructor() {
    this.lab = this.loadSavedLab();
  }

  private loadSavedLab(): AudioLabSettings {
    if (typeof localStorage === "undefined") return { ...DEFAULT_AUDIO_LAB };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_AUDIO_LAB, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_AUDIO_LAB };
  }

  private buildImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
    stereoSpread = 0.85
  ): AudioBuffer {
    const rate = ctx.sampleRate;
    const clampedDur = Math.max(0.3, Math.min(4.8, durationSec));
    const length = Math.max(1, Math.floor(rate * clampedDur));
    const impulse = ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      // Slight per-channel pre-delay offset for authentic stereo width (especially Stadium/Hall)
      const offsetSamples = ch === 1 ? Math.floor(rate * 0.004 * stereoSpread) : 0;
      for (let i = 0; i < length; i++) {
        if (i < offsetSamples) {
          channel[i] = 0;
          continue;
        }
        const t = (i - offsetSamples) / Math.max(1, length - offsetSamples);
        const env = Math.pow(1 - t, decay);
        // Subtle early reflections burst during first 45ms
        const earlyBoost = i < rate * 0.045 && i % 420 < 24 ? 1.35 : 1;
        channel[i] = (Math.random() * 2 - 1) * env * earlyBoost;
      }
    }
    return impulse;
  }

  attach(audioEl: HTMLAudioElement): void {
    if (this.attachedEl === audioEl || this.disabledForCors) return;
    if (typeof window === "undefined") return;
    const ua = navigator.userAgent || "";
    const isIOS =
      /iP(hone|od|ad)/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIOS) {
      this.disabledForCors = true;
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);

      // Sub Punch: peaking 62Hz Q=1.2
      const sub = ctx.createBiquadFilter();
      sub.type = "peaking";
      sub.frequency.value = 62;
      sub.Q.value = 1.2;
      sub.gain.value = 0;

      // Bass Boost: lowshelf 95Hz
      const bass = ctx.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 95;
      bass.gain.value = 0;

      // Optional enhancement clarity shelf
      const treble = ctx.createBiquadFilter();
      treble.type = "highshelf";
      treble.frequency.value = 6500;
      treble.gain.value = 0;

      // Parallel Reverb Convolver + Damping Lowpass
      const convolver = ctx.createConvolver();
      const initialPreset = REVERB_PRESET_PARAMS[this.lab.reverbPreset] || REVERB_PRESET_PARAMS.room;
      convolver.buffer = this.buildImpulseResponse(
        ctx,
        Math.max(0.3, initialPreset.duration),
        initialPreset.decay,
        initialPreset.stereoSpread || 0.85
      );

      const dampFilter = ctx.createBiquadFilter();
      dampFilter.type = "lowpass";
      dampFilter.frequency.value = 6500;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 1;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.96;

      // Anti-clipping Limiter at end of signal chain
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -2;
      compressor.knee.value = 6;
      compressor.ratio.value = 12;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;

      source.connect(sub);
      sub.connect(bass);
      bass.connect(treble);

      // Dry path
      treble.connect(dryGain);
      dryGain.connect(masterGain);

      // Wet reverb path
      treble.connect(convolver);
      convolver.connect(dampFilter);
      dampFilter.connect(wetGain);
      wetGain.connect(masterGain);

      masterGain.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.source = source;
      this.subNode = sub;
      this.bassNode = bass;
      this.trebleNode = treble;
      this.convolver = convolver;
      this.dampFilter = dampFilter;
      this.dryGain = dryGain;
      this.wetGain = wetGain;
      this.masterGain = masterGain;
      this.compressor = compressor;
      this.analyser = analyser;
      this.attachedEl = audioEl;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.applyMode(this.mode);
      this.applyLab(this.lab, false);
    } catch {
      this.disabledForCors = true;
    }
  }

  resume(): void {
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
  }

  setMode(mode: EnhancementMode): void {
    this.mode = mode;
    this.applyMode(mode);
  }

  getMode(): EnhancementMode {
    return this.mode;
  }

  setAudioLab(next: Partial<AudioLabSettings>): AudioLabSettings {
    this.lab = { ...this.lab, ...next };
    this.resume();

    const shouldRebuildIr = next.reverbPreset !== undefined || next.roomSize !== undefined;
    this.applyLab(this.lab, false);

    if (shouldRebuildIr) {
      if (this.irDebounceTimer) window.clearTimeout(this.irDebounceTimer);
      this.irDebounceTimer = window.setTimeout(() => {
        this.rebuildConvolverBuffer(this.lab);
      }, next.reverbPreset !== undefined ? 0 : 120);
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.lab));
    } catch {
      // ignore
    }
    return this.lab;
  }

  getAudioLab(): AudioLabSettings {
    return this.lab;
  }

  private applyMode(mode: EnhancementMode): void {
    if (!this.trebleNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    const targetGain = mode === "hi_res" ? 3.2 : mode === "cd" ? 1.8 : 0;
    this.trebleNode.gain.setTargetAtTime(targetGain, now, 0.04);
  }

  private rebuildConvolverBuffer(settings: AudioLabSettings): void {
    if (!this.ctx || !this.convolver || settings.reverbPreset === "off") return;
    const preset = REVERB_PRESET_PARAMS[settings.reverbPreset];
    const roomScale = 0.55 + (Math.max(0, Math.min(100, settings.roomSize)) / 100) * 0.9;
    this.convolver.buffer = this.buildImpulseResponse(
      this.ctx,
      preset.duration * roomScale,
      preset.decay,
      preset.stereoSpread
    );
  }

  private applyLab(settings: AudioLabSettings, rebuildIr: boolean): void {
    if (!this.ctx || !this.bassNode || !this.subNode || !this.dryGain || !this.wetGain || !this.dampFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    this.bassNode.gain.setTargetAtTime(Math.max(0, Math.min(12, settings.bassBoost)), now, 0.04);
    this.subNode.gain.setTargetAtTime(Math.max(0, Math.min(12, settings.subPunch)), now, 0.04);

    // Damping lowpass: 0% -> 16000Hz (bright), 100% -> 1800Hz (warm/soft)
    const dampPct = Math.max(0, Math.min(100, settings.damping)) / 100;
    const cutoffHz = 16000 - dampPct * (16000 - 1800);
    this.dampFilter.frequency.setTargetAtTime(cutoffHz, now, 0.04);

    if (settings.reverbPreset === "off") {
      this.dryGain.gain.setTargetAtTime(1, now, 0.04);
      this.wetGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    if (rebuildIr) {
      this.rebuildConvolverBuffer(settings);
    }

    const mixRatio = Math.max(0, Math.min(1, settings.mix / 100));
    const wetRatio = Math.max(0, Math.min(1, settings.wet / 100));
    const targetDry = Math.max(0.35, 1 - mixRatio * 0.55);
    const targetWet = mixRatio * wetRatio * 1.35;

    this.dryGain.gain.setTargetAtTime(targetDry, now, 0.04);
    this.wetGain.gain.setTargetAtTime(targetWet, now, 0.04);
  }

  async getRecordingAudioStream(audioEl: HTMLAudioElement): Promise<MediaStream | null> {
    if (typeof window === "undefined") return null;
    if (!this.ctx || !this.source) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        const ctx = new AudioCtx();
        const source = ctx.createMediaElementSource(audioEl);
        source.connect(ctx.destination);
        this.ctx = ctx;
        this.source = source;
        this.attachedEl = audioEl;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        // ignore
      }
    }
    try {
      if (!this.recordDest) {
        this.recordDest = this.ctx.createMediaStreamDestination();
        const outputNode: AudioNode = this.analyser || this.source;
        outputNode.connect(this.recordDest);
      }
      return this.recordDest.stream;
    } catch {
      return null;
    }
  }

  getFrequencyData(targetBars = 48): number[] {
    if (!this.analyser || !this.freqBuffer) return [];
    this.analyser.getByteFrequencyData(this.freqBuffer);
    const out: number[] = [];
    const step = Math.max(1, this.freqBuffer.length / targetBars);
    for (let i = 0; i < targetBars; i++) {
      const idx = Math.min(this.freqBuffer.length - 1, Math.floor(i * step));
      out.push(this.freqBuffer[idx] / 255);
    }
    return out;
  }

  dispose(): void {
    try {
      if (this.irDebounceTimer) window.clearTimeout(this.irDebounceTimer);
      this.source?.disconnect();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}

export const webAudioEnhancer = new WebAudioEnhancer();
