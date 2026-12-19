import React from "react";
import { Check } from "lucide-react";
import { LANGUAGE_OPTIONS } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { SettingsLayout } from "./SettingsLayout";

export const LanguageSettingsPage: React.FC = () => {
  const { settings, updateSettings, showToast } = useMelodra();
  const isId = settings.language === "id";

  return (
    <SettingsLayout
      title={isId ? "Bahasa" : "Language"}
      subtitle={
        isId
          ? "Pilih bahasa tampilan utama aplikasi Melodra."
          : "Choose your preferred display language for Melodra."
      }
    >
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {LANGUAGE_OPTIONS.map((lang) => {
          const active = settings.language === lang.id;
          return (
            <button
              key={lang.id}
              type="button"
              onClick={() => {
                updateSettings({ language: lang.id });
                showToast(`${lang.native} (${lang.region})`);
              }}
              className="p-3.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                backgroundColor: active ? "var(--surface-raised)" : "var(--surface)",
              }}
            >
              <span
                className="w-10 h-10 rounded-xl border text-xs font-bold flex items-center justify-center shrink-0"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: active ? "var(--accent)" : "var(--bg)",
                  color: active ? "var(--accent-ink)" : "var(--text-secondary)",
                }}
              >
                {lang.region}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {lang.native}
                </p>
                <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  {lang.english}
                </p>
              </div>
              {active && <Check size={17} style={{ color: "var(--accent)" }} className="shrink-0" />}
            </button>
          );
        })}
      </section>
      <p className="text-xs px-1 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
        {isId
          ? "Catatan: beberapa label teknis tetap memakai bahasa Inggris atau Indonesia selagi terjemahan penuh dilengkapi."
          : "Note: some labels fall back to English or Indonesian while full localization expands."}
      </p>
    </SettingsLayout>
  );
};
