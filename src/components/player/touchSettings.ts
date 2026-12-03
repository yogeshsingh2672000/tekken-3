"use client";

import { useCallback, useState } from "react";

export type ControlSize = "s" | "m" | "l";

export type TouchSettings = {
  size: ControlSize;
  opacity: number; // 0.3 - 1
  leftHanded: boolean; // D-pad on the right, action buttons on the left
  combos: boolean; // show the two-button shortcut buttons
  vibrate: boolean; // short buzz on press (Android only)
  hidden: boolean; // hide on-screen controls (e.g. when a Bluetooth controller is paired)
};

const DEFAULTS: TouchSettings = {
  size: "m",
  opacity: 0.8,
  leftHanded: false,
  combos: true,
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
