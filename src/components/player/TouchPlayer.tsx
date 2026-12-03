"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  canLockLandscape,
  canVibrate,
  enterFullscreen,
  exitFullscreen,
  fullscreenSupported,
  isFullscreen,
  isIOS,
  isStandalone,
  keepScreenAwake,
  readSafeAreaInsets,
} from "./device";
import { canUseThreads, clickEmulatorStart, emulator, loadEmulator } from "./emulator";
import TouchControls from "./TouchControls";
import TouchMenu from "./TouchMenu";
import { computeTouchLayout } from "./touchLayout";
import { shortcutsFor, useTouchSettings } from "./touchSettings";
import type { PlayerProps } from "./types";
import styles from "./TouchPlayer.module.css";

const TIP_KEY = "ps1arcade.tip.chord-pad.v1";

const readViewport = () => ({
  width: window.innerWidth,
  height: window.innerHeight,
  insets: readSafeAreaInsets(),
});

/** Phones and tablets: full screen, landscape only, see-through touch controls over the game. */
export default function TouchPlayer({ title, gameUrl, biosUrl }: PlayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [settings, updateSettings] = useTouchSettings();
  const [viewport, setViewport] = useState(readViewport);
  const [ready, setReady] = useState(false);
  const [requested, setRequested] = useState(false);
  const [started, setStarted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [caps] = useState(() => ({
    fullscreen: fullscreenSupported(),
    lockLandscape: canLockLandscape(),
    vibrate: canVibrate(),
    threads: canUseThreads(),
    iosHomeScreenTip: isIOS() && !fullscreenSupported() && !isStandalone(),
  }));

  const portrait = viewport.height > viewport.width;
  const { size, leftHanded, combos, buttonStyle, chordZone } = settings;
  const shortcutsKey = JSON.stringify(shortcutsFor(settings));
  const layout = useMemo(
    () =>
      computeTouchLayout(viewport.width, viewport.height, viewport.insets, {
        size,
        leftHanded,
        combos,
        buttonStyle,
        chordZone,
        shortcuts: JSON.parse(shortcutsKey),
      }),
    [viewport, size, leftHanded, combos, buttonStyle, chordZone, shortcutsKey],
  );

  // One-time tip explaining the 2×2 pad, shown a moment after the first game starts.
  const [tip, setTip] = useState(false);
  useEffect(() => {
    if (!started || buttonStyle !== "fighting") return;
    try {
      if (window.localStorage.getItem(TIP_KEY)) return;
    } catch {
      /* storage unavailable: show it anyway */
    }
    const show = window.setTimeout(() => {
      setTip(true);
      try {
        window.localStorage.setItem(TIP_KEY, "1");
      } catch {
        /* ignore */
      }
    }, 600);
    const hide = window.setTimeout(() => setTip(false), 7500);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [started, buttonStyle]);

  // Lock the page: no scrolling, zooming, text selection or long-press menus while playing.
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("touch-play");
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", prevent); // iOS pinch-zoom
    document.addEventListener("contextmenu", prevent);
    return () => {
      html.classList.remove("touch-play");
      document.removeEventListener("gesturestart", prevent);
      document.removeEventListener("contextmenu", prevent);
    };
  }, []);

  // Follow rotation, resizing, browser toolbars and fullscreen changes.
  useEffect(() => {
    let timer: number | undefined;
    const onResize = () => {
      setViewport(readViewport());
      // iOS reports the new size a moment after rotating.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setViewport(readViewport()), 350);
    };
    const onFullscreen = () => setFullscreen(isFullscreen());
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("webkitfullscreenchange", onFullscreen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("webkitfullscreenchange", onFullscreen);
    };
  }, []);

  useEffect(() => {
    loadEmulator({
      gameUrl,
      gameName: title,
      biosUrl,
      touch: true,
      onReady: () => setReady(true),
      onStart: () => setStarted(true),
      onError: () => setLoadError(true),
    });
  }, [gameUrl, title, biosUrl]);

  useEffect(() => (started ? keepScreenAwake() : undefined), [started]);

  // Pause while the menu is open or the device is held upright; resume afterwards.
  const autoPaused = useRef(false);
  useEffect(() => {
    const emu = emulator();
    if (!started || !emu) return;
    const hold = menuOpen || portrait;
    if (hold && !emu.paused) {
      emu.pause?.();
      autoPaused.current = true;
    } else if (!hold && autoPaused.current) {
      autoPaused.current = false;
      emu.play?.();
    }
  }, [started, menuOpen, portrait]);

  /** One tap: full screen (+ landscape lock on Android) and start the game with sound. */
  const play = () => {
    if (caps.fullscreen && rootRef.current && !isFullscreen()) void enterFullscreen(rootRef.current);
    if (!requested && ready) {
      clickEmulatorStart();
      setRequested(true);
    }
  };

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2500);
  };
  const slot = () => String(emulator()?.getSettingValue?.("save-state-slot") || "1");
  const save = () => {
    try {
      flash(emulator()?.gameManager?.quickSave(slot()) ? `Saved to slot ${slot()}` : "Couldn't save right now");
    } catch {
      flash("Couldn't save right now");
    }
  };
  const load = () => {
    try {
      emulator()?.gameManager?.quickLoad(slot());
      emulator()?.displayMessage?.(`Loaded slot ${slot()}`);
      setMenuOpen(false);
    } catch {
      flash("No save in this slot yet");
    }
  };
  const toggleFullscreen = () => {
    if (isFullscreen()) void exitFullscreen();
    else if (rootRef.current) void enterFullscreen(rootRef.current);
  };

  const g = layout.game;
  const controlsActive = started && !menuOpen && !portrait;

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={styles.game} style={{ left: g.x, top: g.y, width: g.w, height: g.h } as CSSProperties}>
        <div id="game" className={styles.emu} />
      </div>

      <TouchControls layout={layout} settings={settings} active={controlsActive} onMenu={() => setMenuOpen(true)} />

      {tip && !menuOpen && !portrait && (
        <p className={styles.tipToast} role="status" onClick={() => setTip(false)}>
          Touch <strong>between</strong> two buttons to press both · the <strong>centre</strong> presses all four
        </p>
      )}

      {!requested && !portrait && (
        <div className={styles.overlay}>
          <div className={styles.startCard}>
            <p className={styles.kicker}>PS1 Arcade</p>
            <h1 className={styles.startTitle}>{title}</h1>
            <button type="button" className={styles.playButton} onClick={play} disabled={!ready}>
              {ready ? "▶ Tap to play" : "Loading emulator…"}
            </button>
            {loadError && (
              <p className={styles.error} role="alert">
                Couldn&apos;t load the emulator from cdn.emulatorjs.org. Check the internet connection and reload.
              </p>
            )}
            {caps.iosHomeScreenTip && (
              <p className={styles.tip}>
                Tip: for true full screen, tap Share → <strong>Add to Home Screen</strong> and open it from there.
              </p>
            )}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className={styles.back} href="/">
              ← Library
            </a>
          </div>
        </div>
      )}

      {menuOpen && !portrait && (
        <TouchMenu
          title={title}
          settings={settings}
          update={updateSettings}
          onResume={() => setMenuOpen(false)}
          onSave={save}
          onLoad={load}
          canFullscreen={caps.fullscreen}
          fullscreen={fullscreen}
          onToggleFullscreen={toggleFullscreen}
          showVibrate={caps.vibrate}
          threads={caps.threads}
          notice={notice}
          iosHomeScreenTip={caps.iosHomeScreenTip}
        />
      )}

      {portrait && (
        <div className={styles.rotate} role="dialog" aria-label="Rotate your device">
          <svg className={styles.rotateIcon} viewBox="0 0 64 64" aria-hidden="true">
            <rect x="20" y="8" width="24" height="40" rx="4" />
            <path d="M14 54 Q32 64 50 54 M46 50 L50 54 L45 58" />
          </svg>
          <p className={styles.rotateTitle}>Turn your device sideways</p>
          <p className={styles.rotateText}>PS1 Arcade plays in landscape.</p>
          {caps.lockLandscape && ready && (
            <button type="button" className={styles.playButton} onClick={play}>
              {requested ? "Full screen" : "▶ Play in landscape"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
