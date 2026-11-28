"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import styles from "./Emulator.module.css";

// EmulatorJS (open source, GPL-3.0) — the emulator code and PS1 core load from its official CDN.
const EJS_DATA = "https://cdn.emulatorjs.org/stable/data/";

// Multi-threaded core needs SharedArrayBuffer, which the COOP/COEP headers in next.config.ts enable.
const canUseThreads = () =>
  typeof SharedArrayBuffer === "function" && window.crossOriginIsolated === true;
const noSubscribe = () => () => {};

type Props = {
  gameUrl: string;
  gameName: string;
  biosUrl: string | null;
};

type EjsWindow = Window & Record<string, unknown>;

export default function Emulator({ gameUrl, gameName, biosUrl }: Props) {
  const [loadError, setLoadError] = useState(false);
  // null while server-rendering; the real value once running in the browser.
  const multiCore = useSyncExternalStore(noSubscribe, canUseThreads, () => null);

  useEffect(() => {
    const w = window as unknown as EjsWindow;
    // EmulatorJS is a global, one-per-page script. Guard against React running effects twice.
    if (w.__ejsStarted) return;
    w.__ejsStarted = true;

    const canThread = canUseThreads();

    w.EJS_player = "#game";
    w.EJS_core = "psx"; // PCSX ReARMed core
    w.EJS_gameUrl = gameUrl;
    w.EJS_gameName = gameName;
    w.EJS_biosUrl = biosUrl ?? ""; // empty = core's built-in BIOS replacement
    w.EJS_pathtodata = EJS_DATA;
    w.EJS_color = "#ef4444";
    w.EJS_volume = 0.6;
    w.EJS_threads = canThread;
    // Speed-oriented defaults. They only apply until the player picks something else in the
    // emulator's Settings menu (the player's own choices are remembered and take priority).
    w.EJS_defaultOptions = {
      // Keep the game at full speed: skip drawing a frame when the PC falls behind,
      // instead of letting the whole game (and its sound) slow down.
      pcsx_rearmed_frameskip_type: "auto",
      // Draw the PS1's graphics on a second CPU core.
      ...(canThread ? { pcsx_rearmed_gpu_thread_rendering: "async" } : {}),
    };

    const script = document.createElement("script");
    script.src = `${EJS_DATA}loader.js`;
    script.async = true;
    script.onerror = () => setLoadError(true);
    document.body.appendChild(script);
    // No cleanup: leaving the page does a full reload (plain <a> links), which tears the emulator down.
  }, [gameUrl, gameName, biosUrl]);

  return (
    <>
      <div className={styles.stage}>
        <div id="game" className={styles.game} />
        {loadError && (
          <div className={styles.error} role="alert">
            Couldn&apos;t load the emulator from cdn.emulatorjs.org. Check your internet connection
            and refresh.
          </div>
        )}
      </div>
      {multiCore !== null && (
        <p className={styles.perf}>
          <span className={multiCore ? styles.dotOn : styles.dotOff} aria-hidden="true" />
          {multiCore
            ? "Speed mode: multi-core rendering + auto frame-skip"
            : "Speed mode: auto frame-skip only (multi-core unavailable in this browser)"}
        </p>
      )}
    </>
  );
}
