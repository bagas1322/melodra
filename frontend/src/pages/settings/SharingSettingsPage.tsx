import React from "react";
import { CARD_THEMES, SHARE_RATIOS } from "../../data/constants";
import { useMelodra } from "../../store/useMelodraStore";
import { SettingsLayout } from "./SettingsLayout";

export const SharingSettingsPage: React.FC = () => {
  const { settings, updateSettings } = useMelodra();
  const isId = settings.language === "id";

  return (
    <SettingsLayout title={isId ? "Berbagi & Kartu" : "Sharing & Cards"}>
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Tema Default" : "Default Theme"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CARD_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => updateSettings({ defaultShareTheme: t.id })}
              className="p-2.5 rounded-lg border text-left cursor-pointer"
              style={{
                borderColor: settings.defaultShareTheme === t.id ? "var(--accent)" : "var(--border)",
                backgroundColor: "var(--surface)",
              }}
            >
              <div className="h-7 rounded mb-1.5 border" style={{ backgroundColor: t.bg, borderColor: t.border }} />
              <p className="text-[11px] font-medium truncate" style={{ color: "var(--text-primary)" }}>
                {t.name}
              </p>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Rasio Default" : "Default Aspect Ratio"}
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {SHARE_RATIOS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => updateSettings({ defaultShareRatio: r.id })}
              className="min-h-[46px] px-3 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{
                borderColor: settings.defaultShareRatio === r.id ? "var(--accent)" : "var(--border)",
                backgroundColor: settings.defaultShareRatio === r.id ? "var(--surface-raised)" : "var(--surface)",
                color: "var(--text-primary)",
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </section>

      <section
        className="p-4 rounded-xl border flex items-center justify-between gap-4"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Watermark Melodra" : "Melodra Watermark"}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Tampilkan tanda Melodra pada kartu ekspor PNG." : "Display the Melodra mark on exported PNG cards."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.showWatermark}
          onClick={() => updateSettings({ showWatermark: !settings.showWatermark })}
          className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
          style={{
            backgroundColor: settings.showWatermark ? "var(--accent)" : "var(--border)",
            justifyContent: settings.showWatermark ? "flex-end" : "flex-start",
          }}
        >
          <span className="w-5 h-5 rounded-full bg-white block" />
        </button>
      </section>
    </SettingsLayout>
  );
};
