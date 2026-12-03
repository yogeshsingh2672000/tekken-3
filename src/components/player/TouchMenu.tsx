"use client";

import { shortcutsFor } from "./touchSettings";
import type { ButtonStyle, ChordZone, ControlSize, TouchSettings } from "./touchSettings";
import type { Glyph } from "./types";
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
const STYLES: { value: ButtonStyle; label: string }[] = [
  { value: "fighting", label: "Fighting 2×2" },
  { value: "classic", label: "Classic ◇" },
];
const ZONES: { value: ChordZone; label: string }[] = [
  { value: "narrow", label: "Narrow" },
  { value: "normal", label: "Normal" },
  { value: "wide", label: "Wide" },
];
const GLYPHS: { glyph: Glyph; symbol: string; name: string }[] = [
  { glyph: "square", symbol: "□", name: "Square" },
  { glyph: "triangle", symbol: "△", name: "Triangle" },
  { glyph: "cross", symbol: "✕", name: "Cross" },
  { glyph: "circle", symbol: "○", name: "Circle" },
];

/** Pause screen. The game is paused while this is open. */
export default function TouchMenu(p: Props) {
  const shortcuts = shortcutsFor(p.settings);
  const toggleShortcut = (index: number, glyph: Glyph) => {
    const next = [0, 1].map((i) => [...(shortcuts[i] ?? [])]);
    const current = next[index];
    const has = current.includes(glyph);
    if (has && current.length === 1) return; // a shortcut presses at least one button
    next[index] = GLYPHS.map((g) => g.glyph).filter((g) => (g === glyph ? !has : current.includes(g)));
    p.update({ shortcuts: next });
  };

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

            <Segmented
              label="Action buttons"
              options={STYLES}
              value={p.settings.buttonStyle}
              onChange={(v) => p.update({ buttonStyle: v, shortcuts: null })}
            />
            {p.settings.buttonStyle === "fighting" && (
              <>
                <p className={styles.hint}>
                  Touch a corner for one button, <strong>between</strong> two buttons for both, the{" "}
                  <strong>centre</strong> for all four. Roll your thumb across for quick combos.
                </p>
                <Segmented
                  label="Combo zone"
                  options={ZONES}
                  value={p.settings.chordZone}
                  onChange={(v) => p.update({ chordZone: v })}
                />
              </>
            )}

            <Segmented label="Size" options={SIZES} value={p.settings.size} onChange={(v) => p.update({ size: v })} />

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
            <Toggle label="Shortcut buttons" checked={p.settings.combos} onChange={(v) => p.update({ combos: v })} />
            {p.settings.combos &&
              [0, 1].map((i) => (
                <div key={i} className={styles.row}>
                  <span>Shortcut {i + 1}</span>
                  <div className={styles.chips} role="group" aria-label={`Shortcut ${i + 1} presses`}>
                    {GLYPHS.map((g) => {
                      const on = (shortcuts[i] ?? []).includes(g.glyph);
                      return (
                        <button
                          key={g.glyph}
                          type="button"
                          aria-pressed={on}
                          aria-label={g.name}
                          className={`${on ? styles.chipOn : styles.chip} ${styles[g.glyph]}`}
                          onClick={() => toggleShortcut(i, g.glyph)}
                        >
                          {g.symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            {p.settings.combos && p.settings.shortcuts && (
              <button type="button" className={styles.linkButton} onClick={() => p.update({ shortcuts: null })}>
                Reset shortcuts
              </button>
            )}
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

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className={styles.row}>
      <span>{label}</span>
      <div className={styles.segmented} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={value === o.value ? styles.segOn : styles.seg}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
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
