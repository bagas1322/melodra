import React from "react";
import { motion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { useMelodra } from "../../store/useMelodraStore";
import { AuthProvider } from "../../types/music";

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
    />
  </svg>
);

const SpotifyMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.59 14.42a.62.62 0 0 1-.86.2c-2.35-1.44-5.31-1.76-8.8-.96a.62.62 0 1 1-.28-1.22c3.82-.87 7.1-.5 9.74 1.12a.62.62 0 0 1 .2.86Zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.16a.78.78 0 1 1-.45-1.49c3.63-1.1 8.15-.57 11.24 1.33a.78.78 0 0 1 .25 1.06Zm.1-2.83C14.7 8.95 9.37 8.77 6.3 9.7a.93.93 0 1 1-.54-1.78c3.52-1.07 9.4-.86 13.1 1.34a.93.93 0 0 1-.95 1.6Z" />
  </svg>
);

export const OAuthLoginCard: React.FC = () => {
  const { startOAuthLogin, isLoading, authError } = useAuth();
  const { settings, showToast } = useMelodra();
  const isId = settings.language === "id";

  const handleLogin = async (provider: AuthProvider) => {
    try {
      await startOAuthLogin(provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memulai login.";
      showToast(msg);
    }
  };

  return (
    <section
      className="rounded-2xl p-5 space-y-4 border"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div className="space-y-1">
        <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          {isId ? "Masuk ke Melodra" : "Sign in to Melodra"}
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {isId
            ? "Hubungkan akun untuk mencadangkan profil, playlist, lagu disukai, dan statistik Wrapped agar tetap aman."
            : "Connect an account to back up your profile, playlists, liked songs, and Wrapped stats."}
        </p>
      </div>

      {authError && (
        <div
          className="px-3.5 py-2.5 rounded-lg border text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--bg)",
            borderColor: "var(--accent)",
            color: "var(--text-primary)",
          }}
          role="alert"
        >
          {authError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          disabled={isLoading}
          onClick={() => void handleLogin("google")}
          className="flex-1 min-h-[46px] px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
          style={{
            backgroundColor: "#FFFFFF",
            borderColor: "#E2E5E9",
            color: "#181816",
          }}
        >
          <GoogleMark />
          <span>{isId ? "Lanjutkan dengan Google" : "Continue with Google"}</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          disabled={isLoading}
          onClick={() => void handleLogin("spotify")}
          className="flex-1 min-h-[46px] px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: "#1DB954", color: "#0B0B0A" }}
        >
          <SpotifyMark />
          <span>{isId ? "Lanjutkan dengan Spotify" : "Continue with Spotify"}</span>
        </motion.button>
      </div>
    </section>
  );
};
