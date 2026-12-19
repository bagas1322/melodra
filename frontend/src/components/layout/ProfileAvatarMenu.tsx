import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, Disc3, Settings, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useInstallPrompt } from "../../context/InstallContext";
import { useMelodra } from "../../store/useMelodraStore";

/**
 * Shortcut ikon avatar bulat di pojok kanan atas halaman utama mobile
 * (Profil, Wrapped, Rekomendasi, Pengaturan) agar button bar bawah tetap lega (4 tab).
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
    { path: "/profile", label: isId ? "Profil" : "Profile", Icon: User },
    { path: "/wrapped", label: "Wrapped", Icon: Disc3 },
    { path: "/discover", label: isId ? "Rekomendasi" : "Discover", Icon: Compass },
    { path: "/settings", label: isId ? "Pengaturan" : "Settings", Icon: Settings },
  ];

  return (
    <div className="relative lg:hidden shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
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

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -4 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="absolute right-0 mt-2 w-48 rounded-2xl border p-1.5 shadow-2xl z-50 melodra-glass"
              style={{
                backgroundColor: "var(--glass-bg, var(--surface))",
                borderColor: "var(--border)",
                backdropFilter: settings.materialStyle === "liquid" ? "blur(24px) saturate(180%)" : undefined,
                WebkitBackdropFilter: settings.materialStyle === "liquid" ? "blur(24px) saturate(180%)" : undefined,
              }}
            >
              {items.map(({ path, label, Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(path);
                  }}
                  className="w-full px-3 min-h-[40px] rounded-xl flex items-center gap-2.5 text-xs font-semibold cursor-pointer hover:bg-black/10"
                  style={{ color: "var(--text-primary)" }}
                >
                  <Icon size={15} />
                  <span className="flex-1 text-left">{label}</span>
                  {path === "/settings" && updateAvailable && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold uppercase">
                      New
                    </span>
                  )}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
