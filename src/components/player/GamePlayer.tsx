"use client";

import { useSyncExternalStore } from "react";
import DesktopPlayer from "./DesktopPlayer";
import { isTouchDevice } from "./device";
import TouchPlayer from "./TouchPlayer";
import type { PlayerProps } from "./types";

const noSubscribe = () => () => {};
const detectMode = () => (isTouchDevice() ? "touch" : "desktop");

/** Picks the phone/tablet player or the desktop one. Add ?touch=1 / ?touch=0 to the URL to force one. */
export default function GamePlayer(props: PlayerProps) {
  // null during server rendering: the device type is only known in the browser.
  const mode = useSyncExternalStore(noSubscribe, detectMode, () => null);
  if (mode === null) return null;
  return mode === "touch" ? <TouchPlayer {...props} /> : <DesktopPlayer {...props} />;
}
