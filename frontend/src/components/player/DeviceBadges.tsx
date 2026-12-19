import React, { useEffect, useState } from "react";
import { audioEngine } from "../../services/audioEngine";
import { useMelodra } from "../../store/useMelodraStore";
import { BatteryIcon, SpeakerIcon } from "../common/Icons";
import { ModalSheet } from "../common/ModalSheet";

interface BatteryManager {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export const DeviceBadges: React.FC = () => {
  const { showToast, settings } = useMelodra();
  const [battery, setBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedSinkId, setSelectedSinkId] = useState<string>("default");
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManager> };
    if (typeof nav.getBattery !== "function") return;
    let manager: BatteryManager | null = null;
    const sync = () => {
      if (!manager) return;
      setBattery({ level: Math.round(manager.level * 100), charging: manager.charging });
    };
    nav
      .getBattery()
      .then((bm) => {
        manager = bm;
        sync();
        bm.addEventListener("levelchange", sync);
        bm.addEventListener("chargingchange", sync);
      })
      .catch(() => {
        setBattery(null);
      });
    return () => {
      if (manager) {
        manager.removeEventListener("levelchange", sync);
        manager.removeEventListener("chargingchange", sync);
      }
    };
  }, []);

  const openOutputPicker = async () => {
    setPickerOpen(true);
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices.filter((d) => d.kind === "audiooutput");
      setOutputDevices(outputs);
    } catch {
      setOutputDevices([]);
    }
  };

  const handleSelectDevice = async (device: MediaDeviceInfo) => {
    const ok = await audioEngine.setSinkId(device.deviceId);
    if (ok) {
      setSelectedSinkId(device.deviceId);
      showToast(settings.language === "id" ? "Output audio diganti" : "Audio output switched");
    } else {
      showToast(
        settings.language === "id"
          ? "Browser ini memakai output default sistem"
          : "This browser uses the system default output"
      );
    }
    setPickerOpen(false);
  };

  const activeDeviceLabel =
    outputDevices.find((d) => d.deviceId === selectedSinkId)?.label ||
    (settings.language === "id" ? "Speaker perangkat" : "Device speaker");

  return (
    <>
      <div className="flex items-center gap-2">
        {battery && (
          <div
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full border text-xs tabular-nums"
            style={{ borderColor: "var(--border)", color: "var(--text-secondary)", backgroundColor: "var(--surface)" }}
            title={battery.charging ? "Sedang mengisi daya" : "Status baterai"}
          >
            <BatteryIcon size={14} />
            <span>{battery.level}%</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => void openOutputPicker()}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full border text-xs cursor-pointer transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--text-secondary)", backgroundColor: "var(--surface)" }}
          aria-label="Pilih output audio"
        >
          <SpeakerIcon size={14} />
          <span className="max-w-[110px] truncate">{activeDeviceLabel}</span>
        </button>
      </div>

      <ModalSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={settings.language === "id" ? "Output Audio" : "Audio Output"}
      >
        {outputDevices.length > 0 ? (
          <div className="flex flex-col gap-2">
            {outputDevices.map((d, i) => {
              const label = d.label || `${settings.language === "id" ? "Perangkat Audio" : "Audio Device"} ${i + 1}`;
              const active = d.deviceId === selectedSinkId;
              return (
                <button
                  key={d.deviceId || i}
                  type="button"
                  onClick={() => void handleSelectDevice(d)}
                  className="w-full px-4 min-h-[48px] rounded-lg border text-left text-sm font-medium cursor-pointer"
                  style={{
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    backgroundColor: active ? "var(--surface-raised)" : "var(--bg)",
                    color: "var(--text-primary)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {settings.language === "id"
              ? "Browser ini belum mendukung pemilihan output audio langsung. Sambungkan earphone atau headset melalui pengaturan sistem perangkat."
              : "This browser does not expose audio output switching. Connect headphones or speakers through your device settings."}
          </p>
        )}
      </ModalSheet>
    </>
  );
};
