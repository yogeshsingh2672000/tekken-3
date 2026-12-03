"use client";

import { useEffect, useState } from "react";
import { canUseThreads, loadEmulator } from "./emulator";
import type { PlayerProps } from "./types";
import styles from "./DesktopPlayer.module.css";

/** PC layout: header bar + 4:3 game screen. Unchanged behaviour from before phone support. */
export default function DesktopPlayer({ title, gameUrl, biosUrl }: PlayerProps) {
  const [loadError, setLoadError] = useState(false);
  const [multiCore] = useState(canUseThreads);

  useEffect(() => {
    loadEmulator({ gameUrl, gameName: title, biosUrl, touch: false, onError: () => setLoadError(true) });
  }, [gameUrl, title, biosUrl]);

  return (
    <main className={styles.main}>
      <header className={styles.bar}>
        {/* Plain <a> on purpose: a full reload shuts the emulator (and its audio) down cleanly. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={styles.back} href="/">
          ← Library
        </a>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.hint}>
          Press <strong>Start Game</strong>, then the 🎮 icon in the toolbar to see or change keys. Gamepads work too.
        </p>
      </header>

      <div className={styles.stage}>
        <div id="game" className={styles.game} />
        {loadError && (
          <div className={styles.error} role="alert">
            Couldn&apos;t load the emulator from cdn.emulatorjs.org. Check your internet connection and refresh.
          </div>
        )}
      </div>

      <p className={styles.perf}>
        <span className={multiCore ? styles.dotOn : styles.dotOff} aria-hidden="true" />
        {multiCore
          ? "Speed mode: multi-core rendering + auto frame-skip"
          : "Speed mode: auto frame-skip only (multi-core unavailable in this browser)"}
      </p>
    </main>
  );
}
