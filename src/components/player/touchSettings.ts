"use client";

import { useCallback, useState } from "react";
import type { Glyph } from "./types";

export type ControlSize = "s" | "m" | "l";
/** fighting: 2×2 pad where touching between buttons presses both. classic: ◇ diamond. */
export type ButtonStyle = "fighting" | "classic";
/** How wide the "press both" strips between pad buttons are. */
export type ChordZone = "narrow" | "normal" | "wide";

export type TouchSettings = {
  size: ControlSize;
  opacity: number; // 0.25 - 1
  leftHanded: boolean; // D-pad on the right, action buttons on the left
  buttonStyle: ButtonStyle;
  chordZone: ChordZone;
  combos: boolean; // show the two shortcut buttons
  shortcuts: Glyph[][] | null; // what each shortcut presses; null = defaults for the button style
  vibrate: boolean; // short buzz on press (Android only)
  hidden: boolean; // hide on-screen controls (e.g. when a Bluetooth controller is paired)
};

/**
 * Shortcut defaults. With the 2×2 pad every side-by-side pair and all-four are one touch,
 * so the shortcuts cover the two diagonal pairs the pad cannot reach.
 */
export const DEFAULT_SHORTCUTS: Record<ButtonStyle, Glyph[][]> = {
  fighting: [
    ["square", "circle"],
    ["triangle", "cross"],
  ],
  classic: [
    ["square", "cross"],
    ["triangle", "circle"],
  ],
};

export const shortcutsFor = (s: TouchSettings): Glyph[][] => s.shortcuts ?? DEFAULT_SHORTCUTS[s.buttonStyle];

const DEFAULTS: TouchSettings = {
  size: "m",
  opacity: 0.8,
  leftHanded: false,
  buttonStyle: "fighting",
  chordZone: "normal",
  combos: true,
  shortcuts: null,
  vibrate: true,
  hidden: false,
};

const KEY = "ps1arcade.touch-controls.v1";

function load(): TouchSettings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<TouchSettings>) };
  } catch {
    /* storage unavailable (private mode etc.) */
  }
  return DEFAULTS;
}

/** Per-device control settings, remembered in this browser. Client-only (touch player). */
export function useTouchSettings(): [TouchSettings, (patch: Partial<TouchSettings>) => void] {
  const [settings, setSettings] = useState<TouchSettings>(load);
  const update = useCallback((patch: Partial<TouchSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  return [settings, update];
}
