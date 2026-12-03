// Browser/device helpers for the touch player. Everything degrades quietly when unsupported.

type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type LockableOrientation = ScreenOrientation & { lock?: (orientation: string) => Promise<void> };

const isIPadOS = () => navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent);

/** Phones and tablets get the touch player; PCs (even with touch screens) keep the desktop one. */
export function isTouchDevice(): boolean {
  const forced = new URLSearchParams(window.location.search).get("touch");
  if (forced === "1") return true;
  if (forced === "0") return false;
  return window.matchMedia("(pointer: coarse)").matches || isIPadOS();
}

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || isIPadOS();

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const canVibrate = () => typeof navigator.vibrate === "function";

export function vibrate(ms: number) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

export function fullscreenSupported(): boolean {
  const el = document.documentElement as FsElement;
  return typeof el.requestFullscreen === "function" || typeof el.webkitRequestFullscreen === "function";
}

export function isFullscreen(): boolean {
  const d = document as FsDocument;
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement);
}

/** Android can lock to landscape (only while fullscreen). iPhone/iPad cannot. */
export function canLockLandscape(): boolean {
  const o = screen.orientation as LockableOrientation | undefined;
  return !isIOS() && fullscreenSupported() && typeof o?.lock === "function";
}

/** Must be called from a tap handler: the fullscreen request happens synchronously. */
export async function enterFullscreen(el: HTMLElement): Promise<void> {
  const e = el as FsElement;
  try {
    if (e.requestFullscreen) await e.requestFullscreen({ navigationUI: "hide" });
    else if (e.webkitRequestFullscreen) await e.webkitRequestFullscreen();
  } catch {
    /* refused by the browser */
  }
  try {
    await (screen.orientation as LockableOrientation | undefined)?.lock?.("landscape");
  } catch {
    /* not supported here */
  }
}

export async function exitFullscreen(): Promise<void> {
  const d = document as FsDocument;
  try {
    if (d.exitFullscreen && d.fullscreenElement) await d.exitFullscreen();
    else if (d.webkitExitFullscreen && d.webkitFullscreenElement) await d.webkitExitFullscreen();
  } catch {
    /* already out */
  }
}

/** Keeps the screen from dimming while playing (needs HTTPS; silently skipped on plain HTTP). */
export function keepScreenAwake(): () => void {
  let sentinel: WakeLockSentinel | null = null;
  let stopped = false;
  const request = async () => {
    if (stopped || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try {
      sentinel = await navigator.wakeLock.request("screen");
    } catch {
      /* not allowed here */
    }
  };
  const onVisibility = () => void request();
  void request();
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", onVisibility);
    sentinel?.release().catch(() => {});
  };
}

/** Safe-area insets (notch, rounded corners, home indicator) in CSS pixels. */
export function readSafeAreaInsets() {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;" +
    "padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const insets = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  };
  probe.remove();
  return insets;
}
