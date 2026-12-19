import React, { useState } from "react";
import { clearBackendCache } from "../../services/api";
import { useMelodra } from "../../store/useMelodraStore";
import { SettingsLayout } from "./SettingsLayout";

export const DataSettingsPage: React.FC = () => {
  const { settings, updateSettings, clearSearchHistory, showToast } = useMelodra();
  const isId = settings.language === "id";
  const [clearing, setClearing] = useState(false);

  const handleClearCache = async () => {
    setClearing(true);
    try {
      const removed = await clearBackendCache();
      showToast(
        isId
          ? `Cache dibersihkan (${removed} entri)`
          : `Cache cleared (${removed} entries)`
      );
    } catch {
      showToast(isId ? "Gagal membersihkan cache backend" : "Could not clear backend cache");
    } finally {
      setClearing(false);
    }
  };

  return (
    <SettingsLayout title={isId ? "Data & Cache" : "Data & Cache"}>
      <section
        className="p-4 rounded-xl border flex items-center justify-between gap-4"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {isId ? "Pengingat Wrapped Bulanan" : "Monthly Wrapped Reminder"}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {isId ? "Tampilkan pintasan Wrapped di Beranda." : "Keep the Wrapped shortcut visible on Home."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.monthlyWrappedReminder}
          onClick={() => updateSettings({ monthlyWrappedReminder: !settings.monthlyWrappedReminder })}
          className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
          style={{
            backgroundColor: settings.monthlyWrappedReminder ? "var(--accent)" : "var(--border)",
            justifyContent: settings.monthlyWrappedReminder ? "flex-end" : "flex-start",
          }}
        >
          <span className="w-5 h-5 rounded-full bg-white block" />
        </button>
      </section>

      <div className="space-y-3">
        <button
          type="button"
          disabled={clearing}
          onClick={() => void handleClearCache()}
          className="w-full min-h-[48px] px-4 rounded-xl border text-sm font-medium text-left cursor-pointer disabled:opacity-60"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
        >
          {isId ? "Bersihkan cache stream & katalog" : "Clear stream & catalog cache"}
        </button>
        <button
          type="button"
          onClick={clearSearchHistory}
          className="w-full min-h-[48px] px-4 rounded-xl border text-sm font-medium text-left cursor-pointer"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
        >
          {isId ? "Bersihkan riwayat pencarian" : "Clear search history"}
        </button>
      </div>
    </SettingsLayout>
  );
};
