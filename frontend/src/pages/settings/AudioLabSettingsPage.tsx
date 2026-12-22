import React, { useState } from "react";
import { RotateCcw, Sliders, Sparkles } from "lucide-react";
import {
  AudioLabSettings,
  DEFAULT_AUDIO_LAB,
  REVERB_PRESET_PARAMS,
  ReverbPreset,
  webAudioEnhancer,
} from "../../services/audioEnhancer";
import { useMelodra } from "../../store/useMelodraStore";
import { SettingsLayout } from "./SettingsLayout";

const PRESETS: { id: ReverbPreset; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "room", label: "Room" },
  { id: "studio", label: "Studio" },
  { id: "bathroom", label: "Bathroom" },
  { id: "plate", label: "Plate" },
  { id: "hall", label: "Hall" },
  { id: "cathedral", label: "Cathedral" },
  { id: "stadium", label: "Stadium" },
];

export const AudioLabSettingsPage: React.FC = () => {
  const { settings, activeEngine } = useMelodra();
  const isId = settings.language === "id";
  const [lab, setLab] = useState<AudioLabSettings>(() => webAudioEnhancer.getAudioLab());

  const update = (patch: Partial<AudioLabSettings>) => {
    setLab(webAudioEnhancer.setAudioLab(patch));
  };

  const applyPreset = (id: ReverbPreset) => {
    const p = REVERB_PRESET_PARAMS[id];
    update({
      reverbPreset: id,
      mix: p.defaultMix,
      roomSize: p.defaultRoom,
      damping: p.defaultDamping,
      wet: p.defaultWet,
    });
  };

  const resetAll = () => update({ ...DEFAULT_AUDIO_LAB });

  return (
    <SettingsLayout
      title="Audio Lab"
      subtitle={
        isId
          ? "Reverb konser (ConvolverNode) & Bass Boost dengan limiter anti-clipping."
          : "Concert reverb (ConvolverNode) & Bass Boost with anti-clipping limiter."
      }
    >
      {/* Honest notice when playing via YouTube IFrame fallback */}
      {activeEngine === "iframe" && (
        <p
          className="text-[11px] leading-relaxed px-3.5 py-2.5 rounded-xl border bg-amber-50 text-amber-800 border-amber-200"
        >
          {isId
            ? "Catatan: lagu sedang memakai fallback YouTube IFrame yang dibatasi browser. Efek Audio Lab hanya aktif pada sumber audio utama (<audio>)."
            : "Note: playing via YouTube IFrame fallback. Audio Lab effects only apply to the main <audio> stream."}
        </p>
      )}

      {/* Reverb Presets */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={15} style={{ color: "var(--accent)" }} />
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {isId ? "Preset Reverb" : "Reverb Presets"}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => {
            const active = lab.reverbPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="px-4 min-h-[38px] rounded-full border text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? "var(--accent)" : "var(--surface)",
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  color: active ? "var(--accent-ink)" : "var(--text-primary)",
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Reverb Fine-Tune Sliders */}
      <section
        className="space-y-4 p-4 rounded-2xl border melodra-glass"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2">
          <Sliders size={15} style={{ color: "var(--accent)" }} />
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Fine-Tune Reverb" : "Reverb Controls"}
          </h2>
        </div>

        {(
          [
            { key: "mix", label: "Mix", value: lab.mix, unit: "%" },
            { key: "roomSize", label: isId ? "Room Size (Ukuran Ruang)" : "Room Size", value: lab.roomSize, unit: "%" },
            { key: "damping", label: "Damping", value: lab.damping, unit: "%" },
            { key: "wet", label: "Wet", value: lab.wet, unit: "%" },
          ] as const
        ).map(({ key, label, value, unit }) => (
          <label key={key} className="block space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>{label}</span>
              <span className="font-mono font-bold tabular-nums" style={{ color: "var(--text-primary)" }}>
                {value}
                {unit}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={value}
              onChange={(e) => update({ [key]: Number(e.target.value) })}
              className="w-full melodra-range"
            />
          </label>
        ))}
      </section>

      {/* Bass Boost & Sub Punch */}
      <section
        className="space-y-4 p-4 rounded-2xl border melodra-glass"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Bass Boost & Sub Punch" : "Bass Boost & Sub Punch"}
        </h2>

        {(
          [
            { key: "bassBoost", label: "Bass Boost (95Hz)", value: lab.bassBoost },
            { key: "subPunch", label: "Sub Punch (62Hz)", value: lab.subPunch },
          ] as const
        ).map(({ key, label, value }) => (
          <label key={key} className="block space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>{label}</span>
              <span className="font-mono font-bold tabular-nums" style={{ color: "var(--text-primary)" }}>
                +{value} dB
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={value}
              onChange={(e) => update({ [key]: Number(e.target.value) })}
              className="w-full melodra-range"
            />
          </label>
        ))}

        <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {isId
            ? "DynamicsCompressorNode limiter aktif otomatis di ujung rantai audio agar suara tetap jernih tanpa pecah/clipping."
            : "DynamicsCompressorNode limiter runs automatically at the end of the chain to prevent clipping."}
        </p>
      </section>
    </SettingsLayout>
  );
};
