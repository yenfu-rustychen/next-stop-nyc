"use client";

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;

/**
 * The app's height in px. iOS home-screen apps with a translucent status bar can report a viewport
 * (100vh, 100dvh, fixed inset-0, even innerHeight) shorter than the screen by the status bar's height,
 * leaving a gap under the bottom buttons — there, the physical screen height is the truth.
 */
export function appHeight() {
  if (!(isIOS() && isStandalone())) return innerHeight;
  const portrait = innerHeight >= innerWidth;
  const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  return Math.max(innerHeight, screenH);
}

/** Keep `--app-h` on <html> in sync with the real app height. Returns a cleanup function. */
export function trackAppHeight() {
  const set = () => document.documentElement.style.setProperty("--app-h", `${appHeight()}px`);
  set();
  addEventListener("resize", set);
  addEventListener("orientationchange", set);
  return () => {
    removeEventListener("resize", set);
    removeEventListener("orientationchange", set);
  };
}

/** Screen numbers for the hidden diagnostics panel (triple-tap NEXT STOP). */
export function screenInfo(root: HTMLElement | null) {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const unit = (u: string) => {
    probe.style.height = `100${u}`;
    return Math.round(probe.getBoundingClientRect().height);
  };
  const info = {
    version: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
    standalone: isStandalone(),
    screen: `${screen.width}×${screen.height}`,
    inner: `${innerWidth}×${innerHeight}`,
    visual: visualViewport ? `${Math.round(visualViewport.width)}×${Math.round(visualViewport.height)}` : "-",
    "100vh / dvh / svh / lvh": [unit("vh"), unit("dvh"), unit("svh"), unit("lvh")].join(" / "),
    "safe top / bottom": `${cs.paddingTop} / ${cs.paddingBottom}`,
    "--app-h": getComputedStyle(document.documentElement).getPropertyValue("--app-h"),
    "app frame": root ? `${Math.round(root.getBoundingClientRect().top)}→${Math.round(root.getBoundingClientRect().bottom)}` : "-",
  };
  probe.remove();
  return info;
}
