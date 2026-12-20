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
  { duration: number; decay: number; defaultMix: number; defaultRoom: number; defaultDamping: number }
> = {
  off: { duration: 0.1, decay: 1, defaultMix: 0, defaultRoom: 0, defaultDamping: 50 },
  room: { duration: 0.7, decay: 2.8, defaultMix: 20, defaultRoom: 30, defaultDamping: 55 },
  studio: { duration: 0.9, decay: 3.1, defaultMix: 22, defaultRoom: 38, defaultDamping: 62 },
  bathroom: { duration: 1.3, decay: 2.1, defaultMix: 34, defaultRoom: 48, defaultDamping: 20 },
  plate: { duration: 1.8, decay: 2.4, defaultMix: 30, defaultRoom: 60, defaultDamping: 45 },
  hall: { duration: 2.8, decay: 2.2, defaultMix: 38, defaultRoom: 78, defaultDamping: 38 },
  cathedral: { duration: 4.2, decay: 1.9, defaultMix: 46, defaultRoom: 92, defaultDamping: 28 },
  stadium: { duration: 3.4, decay: 1.7, defaultMix: 44, defaultRoom: 95, defaultDamping: 32 },
};

/**
 * Rantai pemrosesan audio Web Audio API:
 * - BiquadFilterNode (subPunch 62Hz + bassBoost 95Hz + highshelf clarity)
 * - ConvolverNode procedural Impulse Response (8 preset Reverb termasuk Stadium)
 * - Dry/Wet GainNode mixer
 * - DynamicsCompressorNode limiter agar suara tidak pecah/clipping
 * - AnalyserNode (visualizer Radial Poster)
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
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private attachedEl: HTMLAudioElement | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private mode: EnhancementMode = "flat";
  private lab: AudioLabSettings = { ...DEFAULT_AUDIO_LAB };
  private disabledForCors = false;

  private buildImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * Math.max(0.15, Math.min(5, durationSec))));
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        channel[i] = (Math.random() * 2 - 1) * env;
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

      const sub = ctx.createBiquadFilter();
      sub.type = "lowshelf";
      sub.frequency.value = 62;
      sub.gain.value = 0;

      const bass = ctx.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 95;
      bass.gain.value = 0;

      const treble = ctx.createBiquadFilter();
      treble.type = "highshelf";
      treble.frequency.value = 6500;
      treble.gain.value = 0;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.buildImpulseResponse(ctx, 1.2, 2.5);

      const dampFilter = ctx.createBiquadFilter();
      dampFilter.type = "lowpass";
      dampFilter.frequency.value = 4800;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 1;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 20;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.16;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;

      source.connect(sub);
      sub.connect(bass);
      bass.connect(treble);

      // Dry path
      treble.connect(dryGain);
      dryGain.connect(compressor);

      // Wet reverb path
      treble.connect(convolver);
      convolver.connect(dampFilter);
      dampFilter.connect(wetGain);
      wetGain.connect(compressor);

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
      this.compressor = compressor;
      this.analyser = analyser;
      this.attachedEl = audioEl;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.applyMode(this.mode);
      this.applyLab(this.lab);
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
    this.applyLab(this.lab, next.reverbPreset !== undefined || next.roomSize !== undefined);
    try {
      localStorage.setItem("melodra_audio_lab_v1", JSON.stringify(this.lab));
    } catch {
      // ignore
    }
    return this.lab;
  }

  getAudioLab(): AudioLabSettings {
    try {
      const raw = localStorage.getItem("melodra_audio_lab_v1");
      if (raw) {
        this.lab = { ...DEFAULT_AUDIO_LAB, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return this.lab;
  }

  private applyMode(mode: EnhancementMode): void {
    if (!this.trebleNode || !this.compressor || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (mode === "hi_res") {
      this.trebleNode.gain.setTargetAtTime(3.6, now, 0.08);
      this.compressor.ratio.setTargetAtTime(3.0, now, 0.08);
    } else if (mode === "cd") {
      this.trebleNode.gain.setTargetAtTime(2.0, now, 0.08);
      this.compressor.ratio.setTargetAtTime(2.4, now, 0.08);
    } else {
      this.trebleNode.gain.setTargetAtTime(0, now, 0.08);
      this.compressor.ratio.setTargetAtTime(1.8, now, 0.08);
    }
  }

  private applyLab(settings: AudioLabSettings, rebuildIr = false): void {
    if (!this.ctx || !this.bassNode || !this.subNode || !this.dryGain || !this.wetGain || !this.dampFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    this.bassNode.gain.setTargetAtTime(Math.max(0, Math.min(12, settings.bassBoost)), now, 0.06);
    this.subNode.gain.setTargetAtTime(Math.max(0, Math.min(12, settings.subPunch)), now, 0.06);

    const cutoffHz = 9500 - (Math.max(0, Math.min(100, settings.damping)) / 100) * 7200;
    this.dampFilter.frequency.setTargetAtTime(cutoffHz, now, 0.06);

    if (settings.reverbPreset === "off") {
      this.dryGain.gain.setTargetAtTime(1, now, 0.06);
      this.wetGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    if (rebuildIr && this.convolver) {
      const preset = REVERB_PRESET_PARAMS[settings.reverbPreset];
      const roomScale = 0.45 + (settings.roomSize / 100) * 0.95;
      this.convolver.buffer = this.buildImpulseResponse(
        this.ctx,
        preset.duration * roomScale,
        preset.decay
      );
    }

    const mixRatio = Math.max(0, Math.min(1, settings.mix / 100));
    const wetBoost = Math.max(0, Math.min(1, settings.wet / 100));
    const finalWet = mixRatio * wetBoost * 1.1;
    const finalDry = Math.max(0.45, 1 - mixRatio * 0.35);

    this.dryGain.gain.setTargetAtTime(finalDry, now, 0.06);
    this.wetGain.gain.setTargetAtTime(finalWet, now, 0.06);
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
      this.source?.disconnect();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}

export const webAudioEnhancer = new WebAudioEnhancer();
