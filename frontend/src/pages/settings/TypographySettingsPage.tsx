import React from "react";
import { useMelodra } from "../../store/useMelodraStore";
import { AppLanguage, FontChoice, TextScale } from "../../types/music";
import { SettingsLayout } from "./SettingsLayout";

export const TypographySettingsPage: React.FC = () => {
  const { settings, updateSettings } = useMelodra();
  const isId = settings.language === "id";

  const btnStyle = (active: boolean) => ({
    borderColor: active ? "var(--accent)" : "var(--border)",
    backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
    color: "var(--text-primary)",
  });

  return (
    <SettingsLayout title={isId ? "Bahasa & Tipografi" : "Language & Typography"}>
      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Bahasa Aplikasi" : "App Language"}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { id: "id", label: "Bahasa Indonesia" },
              { id: "en", label: "English" },
            ] as { id: AppLanguage; label: string }[]
          ).map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => updateSettings({ language: lang.id })}
              className="min-h-[48px] px-4 rounded-xl border text-sm font-medium cursor-pointer"
              style={btnStyle(settings.language === lang.id)}
            >
              {lang.label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Pilihan Font Judul" : "Display Font"}
        </h2>
        <div className="space-y-2.5">
          {(
            [
              { id: "sans", label: "Clean Sans", sample: "DM Sans", family: '"DM Sans", sans-serif' },
              { id: "condensed", label: "Tall Condensed", sample: "Barlow Condensed", family: '"Barlow Condensed", sans-serif' },
              { id: "serif", label: "Editorial Serif", sample: "Newsreader", family: '"Newsreader", Georgia, serif' },
            ] as { id: FontChoice; label: string; sample: string; family: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => updateSettings({ font: f.id })}
              className="w-full p-4 rounded-xl border text-left cursor-pointer"
              style={btnStyle(settings.font === f.id)}
            >
              <p className="text-xs mb-1" style={{ color: "var(--text-secondary)" }}>
                {f.label} ({f.sample})
              </p>
              <p className="text-2xl font-bold" style={{ fontFamily: f.family }}>
                Melodra Music Player
              </p>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Skala Ukuran Teks" : "Text Size Scale"}
        </h2>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: "sm", label: isId ? "Kecil" : "Small" },
              { id: "md", label: isId ? "Normal" : "Medium" },
              { id: "lg", label: isId ? "Besar" : "Large" },
            ] as { id: TextScale; label: string }[]
          ).map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => updateSettings({ textScale: sc.id })}
              className="min-h-[48px] px-4 rounded-xl border text-sm font-medium cursor-pointer"
              style={btnStyle(settings.textScale === sc.id)}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </section>
    </SettingsLayout>
  );
};
