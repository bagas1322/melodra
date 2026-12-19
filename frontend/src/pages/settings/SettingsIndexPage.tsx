import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Database,
  Headphones,
  History,
  Info,
  LogOut,
  Palette,
  Share2,
  Type,
  User,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useMelodra } from "../../store/useMelodraStore";
import { OAuthLoginCard } from "../../components/auth/OAuthButtons";
import { ModalSheet } from "../../components/common/ModalSheet";
import { SettingsLayout } from "./SettingsLayout";

export const SettingsIndexPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, showToast } = useMelodra();
  const { isAuthenticated, user, provider, logout } = useAuth();
  const isId = settings.language === "id";
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const groups = [
    {
      label: isId ? "AKUN & TAMPILAN" : "ACCOUNT & APPEARANCE",
      items: [
        {
          path: "/settings/profile",
          title: isId ? "Profil Akun" : "Account Profile",
          desc: isId ? "Foto, banner, nama, username, bio" : "Photo, banner, name, username, bio",
          Icon: User,
        },
        {
          path: "/settings/appearance",
          title: isId ? "Tampilan" : "Appearance",
          desc: isId ? "Tema permukaan & warna aksen" : "Surface theme & solid accent",
          Icon: Palette,
        },
        {
          path: "/settings/typography",
          title: isId ? "Bahasa & Tipografi" : "Language & Typography",
          desc: isId ? "Bahasa, font, skala teks" : "Language, font, text scale",
          Icon: Type,
        },
      ],
    },
    {
      label: isId ? "AUDIO & BERBAGI" : "AUDIO & SHARING",
      items: [
        {
          path: "/settings/playback",
          title: isId ? "Pemutaran" : "Playback",
          desc: isId ? "Crossfade, autoplay, kualitas" : "Crossfade, autoplay, quality",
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
          path: "/settings/about",
          title: isId ? "Tentang Melodra" : "About Melodra",
          desc: isId ? "Versi, status offline PWA, dan info layanan" : "Version, PWA offline status, and stack info",
          Icon: Info,
        },
      ],
    },
  ];

  return (
    <SettingsLayout title={isId ? "Pengaturan" : "Settings"} backTo="/profile">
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
              {group.items.map(({ path, title, desc, Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => navigate(path)}
                  className="w-full py-3.5 px-4 flex items-center gap-3.5 text-left cursor-pointer transition-opacity hover:opacity-80 active:opacity-70"
                  style={{ borderColor: "var(--border)" }}
                >
                  <Icon
                    size={19}
                    strokeWidth={1.7}
                    className="shrink-0"
                    style={{ color: "var(--text-secondary)" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                      {title}
                    </p>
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
