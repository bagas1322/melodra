import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronRight,
  Copy,
  Database,
  Download,
  Globe2,
  Headphones,
  History,
  Info,
  LogOut,
  Palette,
  PlusSquare,
  RefreshCw,
  Share,
  Share2,
  Smartphone,
  Type,
  User,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useInstallPrompt } from "../../context/InstallContext";
import { useT } from "../../i18n/translations";
import { useMelodra } from "../../store/useMelodraStore";
import { OAuthLoginCard } from "../../components/auth/OAuthButtons";
import { ModalSheet } from "../../components/common/ModalSheet";
import { SettingsLayout } from "./SettingsLayout";

export const SettingsIndexPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, showToast } = useMelodra();
  const t = useT(settings.language);
  const { isAuthenticated, user, provider, logout } = useAuth();
  const {
    canInstall,
    isInstalled,
    isIOS,
    isAndroid,
    isWindows,
    updateAvailable,
    isCheckingUpdate,
    promptInstall,
    checkForUpdate,
    applyUpdateAndRefresh,
  } = useInstallPrompt();

  const handleUpdateClick = async () => {
    if (updateAvailable) {
      showToast(isId ? "Memuat ulang ke versi terbaru..." : "Reloading to latest version...");
      await applyUpdateAndRefresh();
      return;
    }
    const found = await checkForUpdate();
    if (found) {
      showToast(isId ? "Update baru ditemukan! Memuat ulang..." : "New update found! Reloading...");
      await applyUpdateAndRefresh();
    } else {
      showToast(isId ? "Sudah versi terbaru — memuat ulang..." : "Up to date — refreshing...");
      await applyUpdateAndRefresh();
    }
  };
  const isId = settings.language === "id";
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleInstallClick = async () => {
    if (isInstalled) {
      showToast(isId ? "Melodra sudah terpasang di perangkat ini" : "Melodra is already installed");
      return;
    }
    if (isIOS) {
      setInstallSheetOpen(true);
      return;
    }
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        showToast(isId ? "Melodra berhasil dipasang" : "Melodra installed");
      }
      return;
    }
    setInstallSheetOpen(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      showToast(isId ? "Tautan disalin" : "Link copied");
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast(isId ? "Gagal menyalin tautan" : "Could not copy link");
    }
  };

  const groups = [
    {
      label: t.groupAccount,
      items: [
        {
          path: "/settings/profile",
          title: isId ? "Profil Akun" : "Account Profile",
          desc: isId ? "Foto, banner, nama, username, bio" : "Photo, banner, name, username, bio",
          Icon: User,
        },
        {
          path: "/settings/appearance",
          title: t.appearanceTitle,
          desc: isId ? "Tema terang, konsep gaya & tata letak" : "Light themes, style concept & layout",
          Icon: Palette,
        },
        {
          path: "/settings/language",
          title: t.languageTitle,
          desc: isId ? "10 bahasa internasional" : "10 international languages",
          Icon: Globe2,
        },
        {
          path: "/settings/typography",
          title: t.typographyTitle,
          desc: isId ? "7 font modern & skala ukuran teks" : "7 modern fonts & text scale",
          Icon: Type,
        },
      ],
    },
    {
      label: t.groupAudio,
      items: [
        {
          path: "/settings/playback",
          title: isId ? "Pemutaran" : "Playback",
          desc: isId ? "Crossfade, autoplay, kualitas" : "Crossfade, autoplay, quality",
          Icon: Headphones,
        },
        {
          path: "/settings/audio-lab",
          title: "Audio Lab",
          desc: isId ? "Reverb Stadium & Bass Boost" : "Stadium Reverb & Bass Boost",
          Icon: Headphones,
        },
        {
          path: "/settings/sharing",
          title: isId ? "Berbagi & Kartu" : "Sharing & Cards",
          desc: isId ? "Tema default, rasio, watermark" : "Default theme, ratio, watermark",
          Icon: Share2,
        },
      ],
    },
    {
      label: isId ? "LAINNYA" : "OTHER",
      items: [
        {
          path: "/settings/history",
          title: isId ? "Riwayat" : "History",
          desc: isId ? "Lagu yang pernah diputar & waktu putar" : "Recently played tracks & timestamps",
          Icon: History,
        },
        {
          path: "/settings/data",
          title: isId ? "Data & Cache" : "Data & Cache",
          desc: isId ? "Pengingat Wrapped & bersihkan cache" : "Wrapped reminder & clear cache",
          Icon: Database,
        },
        {
          path: "__install__",
          title: isId ? "Pasang / Download Aplikasi" : "Install / Download App",
          desc: isInstalled
            ? isId
              ? "Berjalan dalam mode aplikasi mandiri"
              : "Running in standalone app mode"
            : isIOS
              ? isId
                ? "Panduan Tambah ke Layar Utama (iOS/Safari)"
                : "Add to Home Screen guide (iOS/Safari)"
              : isAndroid || isWindows
                ? isId
                  ? "Pasang Melodra untuk Android & Windows"
                  : "Install Melodra for Android & Windows"
                : isId
                  ? "Pasang sebagai aplikasi di perangkat ini"
                  : "Install as an app on this device",
          Icon: isIOS ? Smartphone : Download,
          isInstall: true,
        },
        {
          path: "__update__",
          title: isId ? "Pembaruan & Muat Ulang" : "Updates & Refresh",
          desc: updateAvailable
            ? isId
              ? "Versi baru tersedia — ketuk untuk memperbarui"
              : "New version available — tap to update"
            : isId
              ? "Cek pembaruan dan segarkan aplikasi"
              : "Check for updates and refresh app",
          Icon: RefreshCw,
          isUpdate: true,
        },
        {
          path: "/settings/about",
          title: isId ? "Tentang Melodra" : "About Melodra",
          desc: isId ? "Versi, status offline PWA, dan info layanan" : "Version, PWA offline status, and stack info",
          Icon: Info,
        },
      ],
    },
  ];

  return (
    <SettingsLayout title={t.settingsTitle} backTo="/profile">
      {!isAuthenticated ? (
        <OAuthLoginCard />
      ) : (
        <section
          className="rounded-2xl p-4 border flex items-center gap-3.5"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div
            className="w-12 h-12 rounded-full overflow-hidden border shrink-0 flex items-center justify-center font-bold"
            style={{
              backgroundColor: "var(--surface-raised)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          >
            {user?.picture ? (
              <img src={user.picture} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              (user?.name || "M")[0]?.toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span
              className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: provider === "spotify" ? "#1DB954" : "var(--accent)",
                color: provider === "spotify" ? "#0B0B0A" : "var(--accent-ink)",
              }}
            >
              {isId
                ? `Terhubung dengan ${provider === "spotify" ? "Spotify" : "Google"}`
                : `Connected with ${provider === "spotify" ? "Spotify" : "Google"}`}
            </span>
            <p className="text-sm font-semibold truncate mt-1" style={{ color: "var(--text-primary)" }}>
              {user?.name}
            </p>
            <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
              {user?.email}
            </p>
          </div>
        </section>
      )}

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.label} className="space-y-1.5">
            <h2
              className="px-4 text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: "var(--text-secondary)" }}
            >
              {group.label}
            </h2>
            <div
              className="rounded-2xl divide-y"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              {group.items.map(({ path, title, desc, Icon, isInstall, isUpdate }: {
                path: string;
                title: string;
                desc: string;
                Icon: React.ElementType;
                isInstall?: boolean;
                isUpdate?: boolean;
              }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() =>
                    isInstall
                      ? void handleInstallClick()
                      : isUpdate
                        ? void handleUpdateClick()
                        : navigate(path)
                  }
                  className="w-full py-3.5 px-4 flex items-center gap-3.5 text-left cursor-pointer transition-opacity hover:opacity-80 active:opacity-70"
                  style={{ borderColor: "var(--border)" }}
                >
                  <Icon
                    size={19}
                    strokeWidth={1.7}
                    className={`shrink-0 ${isUpdate && isCheckingUpdate ? "animate-spin" : ""}`}
                    style={{
                      color:
                        (isInstall && canInstall) || (isUpdate && updateAvailable)
                          ? "var(--accent)"
                          : "var(--text-secondary)",
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
                        {title}
                      </p>
                      {isUpdate && updateAvailable && (
                        <span
                          className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: "var(--accent)",
                            color: "var(--accent-ink)",
                          }}
                        >
                          {isId ? "Update Tersedia" : "Update Ready"}
                        </span>
                      )}
                      {isInstall && isInstalled && (
                        <span
                          className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: "var(--surface-raised)",
                            color: "var(--accent)",
                          }}
                        >
                          {isId ? "Sudah Terpasang" : "Installed"}
                        </span>
                      )}
                      {isInstall && canInstall && !isInstalled && (
                        <span
                          className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: "var(--accent)",
                            color: "var(--accent-ink)",
                          }}
                        >
                          {isId ? "Siap" : "Ready"}
                        </span>
                      )}
                    </div>
                    <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      {desc}
                    </p>
                  </div>
                  <ChevronRight
                    size={17}
                    strokeWidth={1.7}
                    className="shrink-0"
                    style={{ color: "var(--text-secondary)" }}
                  />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      {isAuthenticated && (
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full text-sm font-medium cursor-pointer transition-opacity hover:opacity-80"
            style={{ color: "var(--accent)" }}
          >
            <LogOut size={16} strokeWidth={1.8} />
            <span>{isId ? "Keluar (Logout)" : "Log out"}</span>
          </button>
        </div>
      )}

      <ModalSheet
        open={installSheetOpen}
        onClose={() => setInstallSheetOpen(false)}
        title={
          isIOS
            ? isId
              ? "Pasang di iPhone / iPad"
              : "Install on iPhone / iPad"
            : isId
              ? "Pasang Melodra"
              : "Install Melodra"
        }
      >
        {isIOS ? (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Safari di iOS tidak mendukung tombol install otomatis. Ikuti 3 langkah singkat ini untuk memasang Melodra di layar utama:"
                : "iOS Safari does not support automatic install prompts. Follow these 3 quick steps to add Melodra to your Home Screen:"}
            </p>
            <ol className="space-y-3">
              {[
                {
                  num: "1",
                  Icon: Share,
                  text: isId
                    ? "Ketuk ikon Bagikan (Share) di bilah bawah Safari."
                    : "Tap the Share icon in Safari's bottom bar.",
                },
                {
                  num: "2",
                  Icon: PlusSquare,
                  text: isId
                    ? "Gulir ke bawah lalu pilih Tambah ke Layar Utama (Add to Home Screen)."
                    : "Scroll down and choose Add to Home Screen.",
                },
                {
                  num: "3",
                  Icon: Check,
                  text: isId
                    ? "Ketuk Tambah di pojok kanan atas untuk memakai Melodra seperti aplikasi native."
                    : "Tap Add in the top-right corner to launch Melodra like a native app.",
                },
              ].map((step) => (
                <li
                  key={step.num}
                  className="flex items-start gap-3 p-3 rounded-xl border"
                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)" }}
                >
                  <span
                    className="w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
                  >
                    {step.num}
                  </span>
                  <p className="text-xs leading-relaxed flex-1" style={{ color: "var(--text-primary)" }}>
                    {step.text}
                  </p>
                  <step.Icon size={16} className="shrink-0 mt-0.5" style={{ color: "var(--text-secondary)" }} />
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setInstallSheetOpen(false)}
              className="w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {isId ? "Mengerti" : "Got it"}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Browser ini belum memunculkan dialog install otomatis. Buka tautan Melodra di Google Chrome atau Microsoft Edge (Android / Windows), lalu pilih menu Install app / Tambahkan ke Dock di Safari Desktop."
                : "This browser has not exposed an automatic install prompt yet. Open Melodra in Google Chrome or Microsoft Edge (Android / Windows), or use File → Add to Dock on Desktop Safari."}
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex-1 min-h-[44px] rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
              >
                {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedLink ? (isId ? "Disalin" : "Copied") : isId ? "Salin Tautan" : "Copy Link"}</span>
              </button>
              <button
                type="button"
                onClick={() => setInstallSheetOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
              >
                {isId ? "Tutup" : "Close"}
              </button>
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title={isId ? "Konfirmasi Logout" : "Confirm Log Out"}
      >
        <p className="text-sm mb-5" style={{ color: "var(--text-secondary)" }}>
          {isId
            ? "Putuskan akun yang terhubung? Playlist dan riwayat lokal tetap tersimpan di perangkat ini."
            : "Disconnect your linked account? Local playlists and history stay on this device."}
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(false)}
            className="flex-1 min-h-[44px] rounded-lg border text-sm font-medium cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
          >
            {isId ? "Batal" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              setLogoutConfirmOpen(false);
              showToast(isId ? "Berhasil keluar" : "Logged out");
            }}
            className="flex-1 min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            {isId ? "Ya, Keluar" : "Yes, Log Out"}
          </button>
        </div>
      </ModalSheet>
    </SettingsLayout>
  );
};
