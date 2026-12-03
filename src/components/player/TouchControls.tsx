"use client";

import { useEffect, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { vibrate } from "./device";
import { emulator } from "./emulator";
import { TouchInput } from "./inputEngine";
import type { ButtonSpec, Glyph, Rect, TouchLayout } from "./touchLayout";
import type { TouchSettings } from "./touchSettings";
import styles from "./TouchControls.module.css";

type Props = {
  layout: TouchLayout;
  settings: TouchSettings;
  /** false before the game starts and while paused / rotated: no input is sent. */
  active: boolean;
  onMenu: () => void;
};

const box = (r: Rect): CSSProperties => ({ left: r.x, top: r.y, width: r.w, height: r.h });

// Rounded plus-shape outline of the D-pad (100x100 viewBox).
const DPAD_PATH =
  "M35 3 H65 Q68 3 68 6 V32 H94 Q97 32 97 35 V65 Q97 68 94 68 H68 V94 Q68 97 65 97 H35 Q32 97 32 94 V68 H6 Q3 68 3 65 V35 Q3 32 6 32 H32 V6 Q32 3 35 3 Z";

export default function TouchControls({ layout, settings, active, onMenu }: Props) {
  const [engine] = useState(
    () =>
      new TouchInput({
        send: (input, down) => emulator()?.gameManager?.simulateInput(0, input, down ? 1 : 0),
        buzz: () => vibrate(12),
      }),
  );

  useEffect(() => engine.setHaptics(settings.vibrate), [engine, settings.vibrate]);
  useEffect(() => engine.setLayout(layout), [engine, layout]);
  useEffect(() => {
    if (!active || settings.hidden) engine.releaseAll();
  }, [engine, active, settings.hidden]);
  useEffect(() => {
    // Never leave a button stuck down when the app loses focus.
    const release = () => engine.releaseAll();
    const onVisibility = () => {
      if (document.visibilityState !== "visible") release();
    };
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onVisibility);
      release();
    };
  }, [engine]);

  const register = (id: string) => (el: Element | null) => engine.register(id, el);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!active) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    engine.down(e.pointerId, e.clientX, e.clientY);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (active) engine.move(e.pointerId, e.clientX, e.clientY);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => engine.up(e.pointerId);

  const menuButton = (
    <button type="button" className={styles.menu} style={box(layout.menu)} onClick={onMenu} aria-label="Pause and menu">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="7" y="5" width="3.5" height="14" rx="1" />
        <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
      </svg>
    </button>
  );

  if (settings.hidden) {
    return (
      <div className={styles.controls} style={{ "--ctl-opacity": settings.opacity } as CSSProperties}>
        {menuButton}
      </div>
    );
  }

  const d = layout.dpad;
  return (
    <div className={styles.controls} style={{ "--ctl-opacity": settings.opacity } as CSSProperties}>
      {layout.surfaces.map((s, i) => (
        <div
          key={i}
          className={styles.surface}
          style={box(s)}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onLostPointerCapture={onUp}
        />
      ))}

      <svg
        className={styles.dpad}
        style={box({ x: d.cx - d.r, y: d.cy - d.r, w: d.r * 2, h: d.r * 2 })}
        viewBox="0 0 100 100"
        aria-hidden="true"
      >
        <path className={styles.dpadEdge} d={DPAD_PATH} />
        <path className={styles.dpadBody} d={DPAD_PATH} />
        <rect ref={register("dpad-up")} className={styles.dpadArm} x="32" y="3" width="36" height="31" rx="3" />
        <rect ref={register("dpad-down")} className={styles.dpadArm} x="32" y="66" width="36" height="31" rx="3" />
        <rect ref={register("dpad-left")} className={styles.dpadArm} x="3" y="32" width="31" height="36" rx="3" />
        <rect ref={register("dpad-right")} className={styles.dpadArm} x="66" y="32" width="31" height="36" rx="3" />
        <path className={styles.dpadArrow} d="M50 12 L57 22 H43 Z M50 88 L57 78 H43 Z M12 50 L22 43 V57 Z M88 50 L78 43 V57 Z" />
      </svg>

      {layout.pad && (
        <>
          {layout.pad.cells.map((c) => (
            <span
              key={c.id}
              data-id={c.id}
              ref={register(c.id)}
              className={`${styles.button} ${styles.cell}`}
              style={{ ...box(c.rect), fontSize: Math.round(c.rect.h * 0.42) }}
              aria-hidden="true"
            >
              <GlyphIcon glyph={c.glyph} />
            </span>
          ))}
          {/* "+" marks: touch between two buttons to press both, the centre presses all four */}
          {seamMarks(layout).map((m, i) => (
            <span key={i} className={styles.seamMark} style={box(m)} aria-hidden="true">
              +
            </span>
          ))}
        </>
      )}

      {layout.buttons.map((b) => (
        <span
          key={b.id}
          data-id={b.id}
          ref={register(b.id)}
          className={`${styles.button} ${b.shape === "circle" ? styles.round : styles.pill} ${styles[b.variant]}`}
          style={{ ...box(b.rect), fontSize: buttonFontSize(b) }}
          aria-hidden="true"
        >
          {b.glyphs
            ? b.glyphs.map((g, i) => (
                <span key={g} className={styles.glyphWrap}>
                  {i > 0 && <span className={styles.plus}>+</span>}
                  <GlyphIcon glyph={g} />
                </span>
              ))
            : b.text}
        </span>
      ))}

      {menuButton}
    </div>
  );
}

/** Text size for a button; shortcut pills with 3-4 symbols shrink them to fit. */
function buttonFontSize(b: ButtonSpec): number {
  if (b.shape === "circle") return Math.round(b.rect.h * 0.5);
  const n = b.glyphs?.length ?? 0;
  return Math.round(b.rect.h * 0.4 * (n > 2 ? 2.2 / n : 1));
}

/** Small "+" marks on the 2×2 pad: on each seam between two buttons, and in the centre. */
function seamMarks(layout: TouchLayout): Rect[] {
  const p = layout.pad;
  if (!p) return [];
  const s = Math.max(14, layout.unit * 0.34);
  const q = p.size / 4; // centre of each row / column
  const at = (x: number, y: number): Rect => ({ x: x - s / 2, y: y - s / 2, w: s, h: s });
  return [
    at(p.cx, p.cy - q), // □ + △
    at(p.cx, p.cy + q), // ✕ + ○
    at(p.cx - q, p.cy), // □ + ✕
    at(p.cx + q, p.cy), // △ + ○
    at(p.cx, p.cy), // all four
  ];
}

function GlyphIcon({ glyph }: { glyph: Glyph }) {
  return (
    <svg className={`${styles.glyph} ${styles[glyph]}`} viewBox="0 0 24 24" aria-hidden="true">
      {glyph === "triangle" && <polygon points="12,4 21,19.5 3,19.5" />}
      {glyph === "circle" && <circle cx="12" cy="12" r="8" />}
      {glyph === "cross" && <path d="M5.5 5.5 L18.5 18.5 M18.5 5.5 L5.5 18.5" />}
      {glyph === "square" && <rect x="5" y="5" width="14" height="14" rx="1" />}
    </svg>
  );
}
