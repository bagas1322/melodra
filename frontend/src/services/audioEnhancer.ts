export type EnhancementMode = "flat" | "cd" | "hi_res";

/**
 * Rantai pemrosesan audio ringan berbasis Web Audio API:
 * - BiquadFilterNode (lowshelf bass + highshelf clarity)
 * - DynamicsCompressorNode (halus, menjaga headroom)
 * - AnalyserNode (untuk visualizer Radial Poster)
 */
class WebAudioEnhancer {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private bassNode: BiquadFilterNode | null = null;
  private trebleNode: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private attachedEl: HTMLAudioElement | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private mode: EnhancementMode = "flat";
  private disabledForCors = false;

  attach(audioEl: HTMLAudioElement): void {
    if (this.attachedEl === audioEl || this.disabledForCors) return;
    if (typeof window === "undefined") return;
    // Bypass Web Audio routing on iOS Safari to prevent suspended/silent audio bugs.
    const ua = navigator.userAgent || "";
    const isIOS =
      /iP(hone|od|ad)/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIOS) {
      this.disabledForCors = true;
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);
      const bass = ctx.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 110;
      bass.gain.value = 0;

      const treble = ctx.createBiquadFilter();
      treble.type = "highshelf";
      treble.frequency.value = 6500;
      treble.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 24;
      compressor.ratio.value = 2.2;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.18;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;

      source.connect(bass);
      bass.connect(treble);
      treble.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.source = source;
      this.bassNode = bass;
      this.trebleNode = treble;
      this.compressor = compressor;
      this.analyser = analyser;
      this.attachedEl = audioEl;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.applyMode(this.mode);
    } catch {
      // Cross-origin streams without CORS headers cannot be routed through Web Audio.
      this.disabledForCors = true;
    }
  }

  resume(): void {
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Mengambil MediaStream audio dari node Web Audio tunggal (singleton)
   * tanpa memanggil createMediaElementSource() dua kali pada elemen <audio> yang sama.
   */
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
        // Ignore resume failure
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

  setMode(mode: EnhancementMode): void {
    this.mode = mode;
    this.applyMode(mode);
  }

  getMode(): EnhancementMode {
    return this.mode;
  }

  private applyMode(mode: EnhancementMode): void {
    if (!this.bassNode || !this.trebleNode || !this.compressor || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (mode === "hi_res") {
      this.bassNode.gain.setTargetAtTime(3.2, now, 0.08);
      this.trebleNode.gain.setTargetAtTime(3.8, now, 0.08);
      this.compressor.ratio.setTargetAtTime(2.6, now, 0.08);
    } else if (mode === "cd") {
      this.bassNode.gain.setTargetAtTime(1.8, now, 0.08);
      this.trebleNode.gain.setTargetAtTime(2.1, now, 0.08);
      this.compressor.ratio.setTargetAtTime(1.8, now, 0.08);
    } else {
      this.bassNode.gain.setTargetAtTime(0, now, 0.08);
      this.trebleNode.gain.setTargetAtTime(0, now, 0.08);
      this.compressor.ratio.setTargetAtTime(1.0, now, 0.08);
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
      // Ignore cleanup errors.
    }
  }
}

export const webAudioEnhancer = new WebAudioEnhancer();
