"use client";

import type { ControlSize, TouchSettings } from "./touchSettings";
import styles from "./TouchMenu.module.css";

type Props = {
  title: string;
  settings: TouchSettings;
  update: (patch: Partial<TouchSettings>) => void;
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  canFullscreen: boolean;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  showVibrate: boolean;
  threads: boolean;
  notice: string | null;
  iosHomeScreenTip: boolean;
};

const SIZES: { value: ControlSize; label: string }[] = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
];

/** Pause screen. The game is paused while this is open. */
export default function TouchMenu(p: Props) {
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="Paused">
      <div className={styles.panel}>
        <header className={styles.head}>
          <div>
            <p className={styles.kicker}>Paused</p>
            <h2 className={styles.title}>{p.title}</h2>
          </div>
          <button type="button" className={styles.primary} onClick={p.onResume} autoFocus>
            ▶ Resume
          </button>
        </header>

        <div className={styles.columns}>
          <section className={styles.section} aria-label="Game">
            <div className={styles.actions}>
              <button type="button" className={styles.action} onClick={p.onSave}>
                Quick save
              </button>
              <button type="button" className={styles.action} onClick={p.onLoad}>
                Quick load
              </button>
              {p.canFullscreen && (
                <button type="button" className={styles.action} onClick={p.onToggleFullscreen}>
                  {p.fullscreen ? "Exit full screen" : "Full screen"}
                </button>
              )}
              {/* Plain <a>: a full page load shuts the emulator and its sound down cleanly. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a className={`${styles.action} ${styles.exit}`} href="/">
                Exit to library
              </a>
            </div>
            {p.notice && (
              <p className={styles.notice} role="status">
                {p.notice}
              </p>
            )}
            <p className={styles.hint}>
              Tap the game picture for the emulator&apos;s own toolbar (more settings, FPS counter).
            </p>
            <p className={styles.hint}>
              Speed mode: {p.threads ? "multi-core + auto frame-skip" : "auto frame-skip (multi-core needs HTTPS)"}
            </p>
            {p.iosHomeScreenTip && (
              <p className={styles.hint}>
                For a true full screen on iPhone: tap Share → <strong>Add to Home Screen</strong>, then open PS1
                Arcade from your home screen.
              </p>
            )}
          </section>

          <section className={styles.section} aria-label="On-screen controls">
            <h3 className={styles.sectionTitle}>On-screen controls</h3>

            <div className={styles.row}>
              <span>Size</span>
              <div className={styles.segmented} role="radiogroup" aria-label="Button size">
                {SIZES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    role="radio"
                    aria-checked={p.settings.size === s.value}
                    className={p.settings.size === s.value ? styles.segOn : styles.seg}
                    onClick={() => p.update({ size: s.value })}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <label className={styles.row}>
              <span>Visibility</span>
              <input
                className={styles.range}
                type="range"
                min={0.25}
                max={1}
                step={0.05}
                value={p.settings.opacity}
                onChange={(e) => p.update({ opacity: Number(e.target.value) })}
              />
            </label>

            <Toggle label="Left-handed (D-pad on the right)" checked={p.settings.leftHanded} onChange={(v) => p.update({ leftHanded: v })} />
            <Toggle label="Combo buttons (□+✕, △+○)" checked={p.settings.combos} onChange={(v) => p.update({ combos: v })} />
            {p.showVibrate && (
              <Toggle label="Vibrate on press" checked={p.settings.vibrate} onChange={(v) => p.update({ vibrate: v })} />
            )}
            <Toggle
              label="Hide controls (using a Bluetooth controller)"
              checked={p.settings.hidden}
              onChange={(v) => p.update({ hidden: v })}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={styles.row}>
      <span>{label}</span>
      <input className={styles.switch} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
