import React from "react";
import { AUDIO_QUALITY_OPTIONS } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { DefaultMediaView } from "../../types/music";
import { SettingsLayout } from "./SettingsLayout";

export const PlaybackSettingsPage: React.FC = () => {
  const { settings, updateSettings, showToast } = useMelodra();
  const isId = settings.language === "id";

  const btnStyle = (active: boolean) => ({
    borderColor: active ? "var(--accent)" : "var(--border)",
    backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
    color: "var(--text-primary)",
  });

  return (
    <SettingsLayout title={isId ? "Pemutaran" : "Playback"}>
      {/* Streaming Audio Quality selector */}
      <section className="space-y-3">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl border flex items-center justify-center text-xs font-bold shrink-0"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--accent)",
            }}
          >
            HD
          </div>
          <div>
            <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Streaming Audio Quality
            </h2>
            <p className="text-xs leading-relaxed mt-0.5" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Pilih kualitas audio streaming. Jika sumber asli tidak mendukung tier yang dipilih, sistem otomatis turun ke bitrate terbaik yang tersedia."
                : "Choose streaming audio quality. Falls back automatically to the highest bitrate the source provides."}
            </p>
          </div>
        </div>

        <div className="mt-3 p-3.5 rounded-xl border flex items-center justify-between gap-3" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="min-w-0">
            <p className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
              {isId ? "Audio Clarity Enhancer (Web Audio EQ)" : "Audio Clarity Enhancer (Web Audio EQ)"}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Aktif otomatis pada CD Lossless / Hi-Res untuk treble lebih jernih & bass lebih dalam."
                : "Automatically enhances treble clarity & bass depth on CD / Hi-Res tiers."}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                audioEnhancementEnabled: settings.audioEnhancementEnabled === false ? true : false,
              })
            }
            className="shrink-0 px-3 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: settings.audioEnhancementEnabled !== false ? "var(--accent)" : "var(--bg)",
              color: settings.audioEnhancementEnabled !== false ? "var(--accent-ink)" : "var(--text-secondary)",
              border: "1px solid var(--border)",
            }}
          >
            {settings.audioEnhancementEnabled !== false ? "ON" : "OFF"}
          </button>
        </div>

        <div className="space-y-2">
          {AUDIO_QUALITY_OPTIONS.map((opt) => {
            const active = settings.streamQuality === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updateSettings({ streamQuality: opt.id });
                  showToast(
                    isId ? `Kualitas diatur ke ${opt.label}` : `Quality set to ${opt.label}`
                  );
                }}
                className="w-full p-3.5 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                  borderColor: active ? "var(--accent)" : "var(--border)",
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {opt.label}
                    </span>
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                      style={{
                        borderColor: active ? "var(--accent)" : "var(--border)",
                        color: active ? "var(--accent)" : "var(--text-secondary)",
                        backgroundColor: "var(--bg)",
                      }}
                    >
                      {opt.badge}
                    </span>
                  </div>
                  <p className="text-xs mt-1 truncate" style={{ color: "var(--text-secondary)" }}>
                    {opt.description}
                  </p>
                </div>

                <span
                  className="w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center"
                  style={{ borderColor: active ? "var(--accent)" : "var(--text-secondary)" }}
                >
                  {active && (
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: "var(--accent)" }}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="p-4 rounded-xl border space-y-3"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Crossfade
          </span>
          <span className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {settings.crossfadeSeconds}s
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={settings.crossfadeSeconds}
          onChange={(e) => updateSettings({ crossfadeSeconds: Number(e.target.value) })}
          className="melodra-range"
        />
      </section>

      <section
        className="p-4 rounded-xl border flex items-center justify-between gap-4"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Autoplay
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Lanjut memutar lagu berikutnya di antrean otomatis."
              : "Automatically advance to the next queued track."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.autoplay}
          onClick={() => updateSettings({ autoplay: !settings.autoplay })}
          className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
          style={{
            backgroundColor: settings.autoplay ? "var(--accent)" : "var(--border)",
            justifyContent: settings.autoplay ? "flex-end" : "flex-start",
          }}
        >
          <span className="w-5 h-5 rounded-full bg-white block" />
        </button>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Tampilan Default Now Playing" : "Default Now Playing View"}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { id: "cover", label: "Cover HD" },
              { id: "lyrics", label: isId ? "Lirik Sinkron" : "Synced Lyrics" },
            ] as { id: DefaultMediaView; label: string }[]
          ).map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => updateSettings({ defaultMediaView: v.id })}
              className="min-h-[48px] px-4 rounded-xl border text-sm font-medium cursor-pointer"
              style={btnStyle(settings.defaultMediaView === v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </section>
    </SettingsLayout>
  );
};
