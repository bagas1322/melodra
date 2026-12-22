export type EnhancementMode = "flat" | "cd" | "hi_res";

/**
 * Pure direct-playback pass-through.
 * Audio Lab (ConvolverNode, BiquadFilterNode, DynamicsCompressorNode, dry/wet gain)
 * has been completely removed so the main <audio> element plays directly with zero latency.
 */
class WebAudioEnhancer {
  private mode: EnhancementMode = "flat";

  constructor() {
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.removeItem("melodra_audio_lab_v1");
      } catch {
        // ignore
      }
    }
  }

  attach(_audioEl: HTMLAudioElement): void {
    // Intentionally empty: keep <audio> playing directly without createMediaElementSource latency.
  }

  resume(): void {
    // Intentionally empty.
  }

  setMode(mode: EnhancementMode): void {
    this.mode = mode;
  }

  getMode(): EnhancementMode {
    return this.mode;
  }

  getFrequencyData(_targetBars = 48): number[] {
    return [];
  }

  dispose(): void {
    // Intentionally empty.
  }
}

export const webAudioEnhancer = new WebAudioEnhancer();
