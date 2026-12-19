import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

interface InstallContextValue {
  deferredPrompt: BeforeInstallPromptEvent | null;
  canInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isWindows: boolean;
  updateAvailable: boolean;
  isCheckingUpdate: boolean;
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
  checkForUpdate: () => Promise<boolean>;
  applyUpdateAndRefresh: () => Promise<void>;
}

const InstallContext = createContext<InstallContextValue | null>(null);

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mediaMatch = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return Boolean(mediaMatch || iosStandalone);
}

function detectPlatform() {
  if (typeof navigator === "undefined") {
    return { isIOS: false, isAndroid: false, isWindows: false };
  }
  const ua = navigator.userAgent || "";
  const isIPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || isIPadOS;
  const isAndroid = /Android/i.test(ua);
  const isWindows = /Windows/i.test(ua);
  return { isIOS, isAndroid, isWindows };
}

export const InstallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const platform = useMemo(() => detectPlatform(), []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let activeReg: ServiceWorkerRegistration | null = null;
    const onUpdateFound = () => {
      const installing = activeReg?.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed" && navigator.serviceWorker.controller) {
          setUpdateAvailable(true);
        }
      });
    };

    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!reg) return;
        activeReg = reg;
        if (reg.waiting) setUpdateAvailable(true);
        reg.addEventListener("updatefound", onUpdateFound);
      })
      .catch(() => {
        // Ignore in unsupported browsers.
      });

    return () => {
      activeReg?.removeEventListener("updatefound", onUpdateFound);
    };
  }, []);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    setIsCheckingUpdate(true);
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting || reg.installing) {
            setUpdateAvailable(true);
            return true;
          }
        }
      }
      return false;
    } catch {
      return false;
    } finally {
      setIsCheckingUpdate(false);
    }
  }, []);

  const applyUpdateAndRefresh = useCallback(async (): Promise<void> => {
    setIsCheckingUpdate(true);
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        }
      }
      if (typeof caches !== "undefined") {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("melodra-shell-")).map((k) => caches.delete(k)));
      }
    } catch {
      // Proceed to reload regardless.
    } finally {
      window.location.reload();
    }
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mq = window.matchMedia?.("(display-mode: standalone)");
    const handleDisplayChange = () => {
      setIsInstalled(detectStandalone());
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    mq?.addEventListener?.("change", handleDisplayChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      mq?.removeEventListener?.("change", handleDisplayChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    if (!deferredPrompt) return "unavailable";
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
    return outcome;
  }, [deferredPrompt]);

  const value = useMemo<InstallContextValue>(
    () => ({
      deferredPrompt,
      canInstall: Boolean(deferredPrompt) && !isInstalled,
      isInstalled,
      isIOS: platform.isIOS,
      isAndroid: platform.isAndroid,
      isWindows: platform.isWindows,
      updateAvailable,
      isCheckingUpdate,
      promptInstall,
      checkForUpdate,
      applyUpdateAndRefresh,
    }),
    [
      deferredPrompt,
      isInstalled,
      platform,
      updateAvailable,
      isCheckingUpdate,
      promptInstall,
      checkForUpdate,
      applyUpdateAndRefresh,
    ]
  );

  return <InstallContext.Provider value={value}>{children}</InstallContext.Provider>;
};

export function useInstallPrompt(): InstallContextValue {
  const ctx = useContext(InstallContext);
  if (!ctx) {
    throw new Error("useInstallPrompt must be used inside InstallProvider");
  }
  return ctx;
}
