import { useSyncExternalStore } from "react";
import { toast } from "@/hooks/use-toast";

// Chrome's install event. Not in TypeScript's DOM types.
type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

let installEvent: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const setInstallEvent = (e: InstallPromptEvent | null) => {
  installEvent = e;
  listeners.forEach((notify) => notify());
};

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// iPads say they are Macs, but Macs have no touch screen.
const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** How this device can install the app: a button, iPhone's manual steps, or not at all. */
export const useInstallMethod = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => (isInstalled() ? null : installEvent ? "button" : isIOS() ? "ios" : null)
  );

export const promptInstall = () => {
  void installEvent?.prompt();
  setInstallEvent(null); // each event can be used once; Chrome sends a new one if they decline
};

export function initPwa() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button
    setInstallEvent(e as InstallPromptEvent);
  });
  window.addEventListener("appinstalled", () => setInstallEvent(null));

  // An installed app can stay open for days. After a deploy its old page files
  // are gone, so load the new version. At most once every 10 seconds.
  window.addEventListener("vite:preloadError", () => {
    const last = Number(sessionStorage.getItem("nomadx:reloadedAt"));
    if (!navigator.onLine || Date.now() - last < 10_000) return;
    sessionStorage.setItem("nomadx:reloadedAt", String(Date.now()));
    window.location.reload();
  });

  // There is no browser bar to show this in the installed app.
  window.addEventListener("offline", () =>
    toast({ title: "You're offline", description: "Some things won't load or save until you're back." })
  );

  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {}); // the site works without it
    });
  }
}
