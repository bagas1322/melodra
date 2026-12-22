import React, { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, Disc3, Headphones, Radio, Settings, User, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useInstallPrompt } from "../../context/InstallContext";
import { useMelodra } from "../../store/useMelodraStore";

/**
 * Menu Profil Mobile berupa Drawer / Sidebar geser halus dari kanan
 * dengan ikon + label lengkap dan ruang lega (Desktop tetap tidak berubah).
 */
export const ProfileAvatarMenu: React.FC = () => {
  const navigate = useNavigate();
  const { profile, settings } = useMelodra();
  const { updateAvailable } = useInstallPrompt();
  const isId = settings.language === "id";
  const [open, setOpen] = useState(false);

  const initials = (profile.name || "M")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const items = [
    { path: "/profile", label: isId ? "Profil Saya" : "My Profile", Icon: User },
    { path: "/discover", label: isId ? "Rekomendasi" : "Discover", Icon: Compass },
    { path: "/listen-together", label: "Listen Together", Icon: Radio },
    { path: "/wrapped", label: "Wrapped 2026", Icon: Disc3 },
    { path: "/settings/audio-lab", label: "Audio Lab", Icon: Headphones },
    { path: "/settings", label: isId ? "Pengaturan" : "Settings", Icon: Settings },
  ];

  const drawer = (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="profile-drawer-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
            className="lg:hidden fixed inset-0 z-[90] bg-black/35 backdrop-blur-[2px]"
            aria-hidden="true"
          />
          <motion.aside
            key="profile-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={isId ? "Menu Profil" : "Profile Menu"}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32, mass: 0.85 }}
            className="lg:hidden fixed top-0 right-0 bottom-0 z-[95] w-[280px] max-w-[82vw] flex flex-col border-l shadow-2xl"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              paddingTop: "calc(1.25rem + env(safe-area-inset-top, 0px))",
              paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            <div className="flex items-center justify-between px-5 pb-5 border-b" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-full overflow-hidden border flex items-center justify-center text-sm font-bold shrink-0"
                  style={{
                    backgroundColor: profile.avatarColor || "var(--accent)",
                    borderColor: "var(--border)",
                    color: "#F8F6F2",
                  }}
                >
                  {profile.avatarDataUrl ? (
                    <img src={profile.avatarDataUrl} alt={profile.name} className="w-full h-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold truncate" style={{ color: "var(--text-primary)" }}>
                    {profile.name || "Pendengar Melodra"}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                    @{profile.username || "pendengar"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isId ? "Tutup menu" : "Close menu"}
                className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
              >
                <X size={16} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
              {items.map(({ path, label, Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(path);
                  }}
                  className="w-full px-3.5 min-h-[48px] rounded-2xl flex items-center gap-3 text-sm font-semibold cursor-pointer active:scale-[0.98] transition-transform hover:bg-black/5"
                  style={{ color: "var(--text-primary)" }}
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: "var(--surface-raised)", color: "var(--text-primary)" }}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="flex-1 text-left truncate">{label}</span>
                  {path === "/settings" && updateAvailable && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold uppercase">
                      New
                    </span>
                  )}
                </button>
              ))}
            </nav>

            <div className="px-5 pt-3 border-t text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>
              Melodra · v1.0.0
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <div className="relative lg:hidden shrink-0">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={isId ? "Menu profil" : "Profile menu"}
        className="w-9 h-9 rounded-full overflow-hidden border flex items-center justify-center text-xs font-bold cursor-pointer shadow-sm"
        style={{
          backgroundColor: profile.avatarColor || "var(--accent)",
          borderColor: "var(--border)",
          color: "#F8F6F2",
        }}
      >
        {profile.avatarDataUrl ? (
          <img src={profile.avatarDataUrl} alt={profile.name} className="w-full h-full object-cover" />
        ) : (
          initials
        )}
      </button>
      {updateAvailable && (
        <span
          aria-label="New update available"
          className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-rose-500 border-2 border-[var(--bg)] pointer-events-none"
        />
      )}
      {typeof document !== "undefined" ? createPortal(drawer, document.body) : null}
    </div>
  );
};
