import React from "react";
import { Check } from "lucide-react";
import { FONT_OPTIONS } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { TextScale } from "../../types/music";
import { SettingsLayout } from "./SettingsLayout";

export const TypographySettingsPage: React.FC = () => {
  const { settings, updateSettings } = useMelodra();
  const isId = settings.language === "id";

  return (
    <SettingsLayout
      title={isId ? "Tipografi" : "Typography"}
      subtitle={
        isId
          ? "Atur karakter font judul dan kenyamanan ukuran teks."
          : "Customize display fonts and comfortable reading scale."
      }
    >
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Pilihan Font Judul" : "Display Font"}
        </h2>
        <div className="space-y-2.5">
          {FONT_OPTIONS.map((f) => {
            const active = settings.font === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => updateSettings({ font: f.id })}
                className="w-full p-4 rounded-2xl border text-left cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                  color: "var(--text-primary)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-medium truncate" style={{ color: "var(--text-secondary)" }}>
                      {f.label} · {f.sample}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0"
                      style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)", color: "var(--text-secondary)" }}
                    >
                      {f.tag}
                    </span>
                  </div>
                  {active && <Check size={16} style={{ color: "var(--accent)" }} className="shrink-0" />}
                </div>
                <p className="text-2xl font-bold truncate" style={{ fontFamily: f.family }}>
                  Melodra Sound Studio
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Skala Ukuran Teks" : "Text Size Scale"}
        </h2>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: "sm", label: isId ? "Kecil" : "Small", sample: "Aa" },
              { id: "md", label: isId ? "Normal" : "Medium", sample: "Aa" },
              { id: "lg", label: isId ? "Besar" : "Large", sample: "Aa" },
            ] as { id: TextScale; label: string; sample: string }[]
          ).map((sc) => {
            const active = settings.textScale === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => updateSettings({ textScale: sc.id })}
                className="p-3.5 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
                  color: "var(--text-primary)",
                }}
              >
                <span
                  className={
                    sc.id === "sm" ? "text-base font-bold" : sc.id === "lg" ? "text-2xl font-bold" : "text-xl font-bold"
                  }
                >
                  {sc.sample}
                </span>
                <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {sc.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </SettingsLayout>
  );
};
