import React, { useState } from "react";
import { motion } from "framer-motion";
import { Camera, Check, Image as ImageIcon } from "lucide-react";
import { BANNER_COLOR_OPTIONS } from "../../data/constants";
import { useAuth } from "../../context/AuthContext";
import { useMelodra } from "../../store/useMelodraStore";
import { OAuthLoginCard } from "../../components/auth/OAuthButtons";
import { SettingsLayout } from "./SettingsLayout";

export const ProfileSettingsPage: React.FC = () => {
  const { profile, updateProfile, settings, showToast } = useMelodra();
  const { isAuthenticated } = useAuth();
  const isId = settings.language === "id";

  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState("");
  const [avatarDataUrl, setAvatarDataUrl] = useState(profile.avatarDataUrl);
  const [bannerColor, setBannerColor] = useState(profile.bannerColor || "#C84B31");
  const [bannerDataUrl, setBannerDataUrl] = useState(profile.bannerDataUrl || "");
  const [saved, setSaved] = useState(false);

  const readFileAsDataUrl = (file: File, onDone: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onDone(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: name.trim() || "Pendengar Melodra",
      username: username.trim().replace(/^@/, "") || "pendengar",
      bio: bio.trim(),
      email: email.trim(),
      avatarDataUrl,
      bannerColor,
      bannerDataUrl,
    });
    setPassword("");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
    showToast(isId ? "Profil berhasil disimpan" : "Profile saved");
  };

  const initials = (name || "M")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const fieldClass =
    "w-full px-3.5 min-h-[48px] rounded-xl text-sm border transition-colors focus:border-[var(--accent)] focus:outline-none";

  const fieldStyle = {
    backgroundColor: "var(--surface)",
    borderColor: "var(--border)",
    color: "var(--text-primary)",
  };

  return (
    <SettingsLayout
      title={isId ? "Profil Akun" : "Account Profile"}
      backTo="/profile"
      useHistoryBack
    >
      {!isAuthenticated && <OAuthLoginCard />}

      <form onSubmit={handleSave} className="space-y-6 pb-8">
        {/* Banner + overlapping centered avatar editor */}
        <div className="space-y-3">
          <div className="relative rounded-2xl border pb-14" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            <div
              className="relative h-28 sm:h-32 w-full rounded-t-2xl overflow-hidden"
              style={{ backgroundColor: bannerColor }}
            >
              {bannerDataUrl && (
                <img src={bannerDataUrl} alt="Banner profil" className="w-full h-full object-cover" />
              )}
              <label
                aria-label={isId ? "Ubah gambar banner" : "Change banner image"}
                className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 h-8 rounded-full text-xs font-medium cursor-pointer bg-black/60 text-white"
              >
                <ImageIcon size={13} strokeWidth={2} />
                <span>{isId ? "Ubah Banner" : "Banner"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) readFileAsDataUrl(file, setBannerDataUrl);
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="absolute left-1/2 -translate-x-1/2 bottom-2 z-10">
              <div className="relative">
                <div
                  className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center text-2xl font-bold border-4"
                  style={{
                    backgroundColor: profile.avatarColor,
                    borderColor: "var(--surface)",
                    color: "#F8F6F2",
                  }}
                >
                  {avatarDataUrl ? (
                    <img src={avatarDataUrl} alt={name} className="w-full h-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <label
                  aria-label={isId ? "Ubah foto profil" : "Change profile photo"}
                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full flex items-center justify-center border-2 cursor-pointer transition-transform active:scale-90"
                  style={{
                    backgroundColor: "var(--accent)",
                    borderColor: "var(--surface)",
                    color: "var(--accent-ink)",
                  }}
                >
                  <Camera size={14} strokeWidth={2} />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) readFileAsDataUrl(file, setAvatarDataUrl);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Quick solid banner colors */}
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Warna solid banner" : "Solid banner color"}
            </span>
            <div className="flex items-center gap-2">
              {BANNER_COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setBannerDataUrl("");
                    setBannerColor(hex);
                  }}
                  aria-label={`Banner ${hex}`}
                  className="w-6 h-6 rounded-full border-2 cursor-pointer transition-transform active:scale-90"
                  style={{
                    backgroundColor: hex,
                    borderColor: !bannerDataUrl && bannerColor === hex ? "var(--text-primary)" : "transparent",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium px-0.5" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Nama" : "Name"}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              className={fieldClass}
              style={fieldStyle}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium px-0.5" style={{ color: "var(--text-secondary)" }}>
              Username
            </span>
            <div className="relative">
              <span
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm select-none"
                style={{ color: "var(--text-secondary)" }}
              >
                @
              </span>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/^@/, ""))}
                placeholder="username"
                className={`${fieldClass} pl-8`}
                style={fieldStyle}
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium px-0.5" style={{ color: "var(--text-secondary)" }}>
              Bio
            </span>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={isId ? "Tulis bio singkat" : "Short bio"}
              className="w-full px-3.5 py-3 rounded-xl text-sm border transition-colors focus:border-[var(--accent)] focus:outline-none"
              style={fieldStyle}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium px-0.5" style={{ color: "var(--text-secondary)" }}>
              Email
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              className={fieldClass}
              style={fieldStyle}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium px-0.5" style={{ color: "var(--text-secondary)" }}>
              {isId ? "Password Baru (opsional)" : "New Password (optional)"}
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={fieldClass}
              style={fieldStyle}
            />
          </label>
        </div>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.98 }}
          className="w-full min-h-[50px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {saved && <Check size={16} strokeWidth={2.2} />}
          <span>{saved ? (isId ? "Tersimpan" : "Saved") : isId ? "Simpan Perubahan" : "Save Changes"}</span>
        </motion.button>
      </form>
    </SettingsLayout>
  );
};
