"use client";

import { useEffect, useState } from "react";
import { useApp } from "./Providers";
import { usePlan } from "./PlanProvider";
import { useIsHydrated, useStoredBooleans } from "./clientHooks";
import { IconDownload } from "./icons";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const INSTALL_DISMISSED_KEY = "railsetu:install-dismissed";

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

export function InstallPrompt() {
  const { t } = useApp();
  const { touched } = usePlan();
  const hydrated = useIsHydrated();
  const [dismissedFlags, toggleDismissed] = useStoredBooleans(INSTALL_DISMISSED_KEY, 1);
  const dismissed = dismissedFlags[0] ?? false;

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  // Register the service worker only in production and only when supported.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration failures should never break the app.
      });
    };
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const isStandalone =
    hydrated &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as NavigatorWithStandalone).standalone === true);

  const show = hydrated && !isStandalone && !installed && !dismissed && deferredPrompt !== null && touched;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    const promptEvent = deferredPrompt;
    setDeferredPrompt(null);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      // Ignore a dismissed or failed native prompt.
    }
  };

  const handleDismiss = () => {
    if (!dismissed) toggleDismissed(0);
    setDeferredPrompt(null);
  };

  if (!show) return null;

  return (
    <aside className="install-banner" role="region" aria-label={t("install.regionAria")}>
      <span className="install-banner__icon" aria-hidden="true">
        <IconDownload className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="install-banner__title">{t("install.title")}</p>
        <p className="install-banner__body">{t("install.body")}</p>
      </div>
      <div className="install-banner__actions">
        <button type="button" className="btn btn-primary" onClick={handleInstall}>
          {t("install.button")}
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleDismiss}>
          {t("install.dismiss")}
        </button>
      </div>
    </aside>
  );
}
