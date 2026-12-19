import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AuthProvider as OAuthProviderName } from "../types/music";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  picture: string;
}

interface StoredAuth {
  user: AuthUser;
  provider: OAuthProviderName;
  sessionToken: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  provider: OAuthProviderName | null;
  sessionToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  startOAuthLogin: (provider: OAuthProviderName) => Promise<void>;
  exchangeOAuthCode: (
    provider: OAuthProviderName,
    code: string,
    state: string | null
  ) => Promise<AuthUser>;
  logout: () => void;
}

const AUTH_STORAGE_KEY = "melodra_oauth_session_v1";
const STATE_STORAGE_KEY = "melodra_oauth_state_v1";

const API_BASE = (
  (import.meta.env.VITE_API_BASE as string | undefined) ||
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  "/api"
).replace(/\/+$/, "");

function readStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (!parsed?.user || !parsed?.provider || !parsed?.sessionToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<StoredAuth | null>(() => readStoredAuth());
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const startOAuthLogin = useCallback(async (provider: OAuthProviderName) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`${API_BASE}/auth/${provider}/login`);
      const payload = (await res.json()) as { url?: string; state?: string; detail?: string };
      if (!res.ok || !payload.url) {
        throw new Error(payload.detail || `Gagal memulai login ${provider}.`);
      }
      if (payload.state) {
        sessionStorage.setItem(STATE_STORAGE_KEY, payload.state);
      }
      window.location.href = payload.url;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal terhubung ke layanan login.";
      setAuthError(message);
      setIsLoading(false);
      throw err;
    }
  }, []);

  const exchangeOAuthCode = useCallback(
    async (provider: OAuthProviderName, code: string, state: string | null): Promise<AuthUser> => {
      setIsLoading(true);
      setAuthError(null);
      try {
        const expectedState = sessionStorage.getItem(STATE_STORAGE_KEY);
        if (expectedState && state && expectedState !== state) {
          throw new Error("State OAuth tidak valid (CSRF check gagal).");
        }
        sessionStorage.removeItem(STATE_STORAGE_KEY);

        const res = await fetch(`${API_BASE}/auth/${provider}/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, state }),
        });
        const payload = (await res.json()) as {
          user?: AuthUser;
          provider?: OAuthProviderName;
          sessionToken?: string;
          detail?: string;
        };
        if (!res.ok || !payload.user || !payload.sessionToken) {
          throw new Error(payload.detail || "Gagal menyelesaikan proses login.");
        }

        const stored: StoredAuth = {
          user: payload.user,
          provider: payload.provider || provider,
          sessionToken: payload.sessionToken,
        };
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(stored));
        setSession(stored);
        return stored.user;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Autentikasi gagal.";
        setAuthError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(STATE_STORAGE_KEY);
    setSession(null);
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user || null,
      provider: session?.provider || null,
      sessionToken: session?.sessionToken || null,
      isAuthenticated: Boolean(session?.user),
      isLoading,
      authError,
      clearAuthError,
      startOAuthLogin,
      exchangeOAuthCode,
      logout,
    }),
    [authError, clearAuthError, exchangeOAuthCode, isLoading, logout, session, startOAuthLogin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
