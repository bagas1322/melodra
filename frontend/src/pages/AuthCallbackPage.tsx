import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useMelodra } from "../store/useMelodraStore";
import { AuthProvider } from "../types/music";
import { ErrorState, LoadingState } from "../components/common/StateViews";

export const AuthCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { exchangeOAuthCode } = useAuth();
  const { updateProfile, showToast, settings } = useMelodra();
  const isId = settings.language === "id";
  const [error, setError] = useState<string | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const oauthError = searchParams.get("error");
    if (oauthError) {
      setError(
        isId
          ? `Login dibatalkan atau ditolak oleh provider (${oauthError}).`
          : `Sign-in was cancelled or denied (${oauthError}).`
      );
      return;
    }

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    if (!code) {
      setError(isId ? "Kode otorisasi tidak ditemukan." : "Authorization code is missing.");
      return;
    }

    const inferredProvider: AuthProvider = state?.startsWith("spotify.") ? "spotify" : "google";

    exchangeOAuthCode(inferredProvider, code, state)
      .then((user) => {
        updateProfile({
          name: user.name,
          email: user.email,
          avatarDataUrl: user.picture || "",
        });
        showToast(
          isId
            ? `Berhasil masuk dengan ${inferredProvider === "spotify" ? "Spotify" : "Google"}`
            : `Signed in with ${inferredProvider === "spotify" ? "Spotify" : "Google"}`
        );
        navigate("/profile", { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Autentikasi gagal.");
      });
  }, [exchangeOAuthCode, isId, navigate, searchParams, showToast, updateProfile]);

  return (
    <div className="min-h-dvh flex items-center justify-center px-6" style={{ backgroundColor: "var(--bg)" }}>
      <div className="w-full max-w-sm">
        {error ? (
          <ErrorState
            title={isId ? "Login gagal" : "Sign-in failed"}
            message={error}
            onRetry={() => navigate("/settings", { replace: true })}
            retryLabel={isId ? "Kembali ke Pengaturan" : "Back to Settings"}
          />
        ) : (
          <LoadingState label={isId ? "Menyelesaikan proses login..." : "Completing sign-in..."} />
        )}
      </div>
    </div>
  );
};
