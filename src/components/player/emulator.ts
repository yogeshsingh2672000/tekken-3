// Thin, typed wrapper around EmulatorJS's browser globals (https://emulatorjs.org, GPL-3.0).
// The emulator code and PS1 core load from its official CDN.

export const EJS_DATA = "https://cdn.emulatorjs.org/stable/data/";

/** PlayStation buttons -> EmulatorJS (libretro) input numbers, as EmulatorJS labels them. */
export const PS = {
  cross: 0,
  square: 1,
  select: 2,
  start: 3,
  up: 4,
  down: 5,
  left: 6,
  right: 7,
  circle: 8,
  triangle: 9,
  l1: 10,
  r1: 11,
  l2: 12,
  r2: 13,
} as const;

/** Action-button symbol -> emulator input. */
export const GLYPH_INPUT: Record<"triangle" | "circle" | "cross" | "square", number> = {
  triangle: PS.triangle,
  circle: PS.circle,
  cross: PS.cross,
  square: PS.square,
};

type GameManager = {
  simulateInput(player: number, index: number, value: number): void;
  quickSave(slot: string): boolean;
  quickLoad(slot: string): void;
};

/** The parts of window.EJS_emulator this app uses. */
export type EmulatorApi = {
  gameManager?: GameManager;
  started?: boolean;
  paused?: boolean;
  play?: () => void;
  pause?: () => void;
  displayMessage?: (message: string, time?: number) => void;
  getSettingValue?: (id: string) => string | null | undefined;
};

type EjsWindow = Window & Record<string, unknown> & { EJS_emulator?: EmulatorApi };

export function emulator(): EmulatorApi | undefined {
  return (window as unknown as EjsWindow).EJS_emulator;
}

/** Multi-threaded core needs SharedArrayBuffer: only on HTTPS/localhost with the COOP/COEP headers. */
export function canUseThreads(): boolean {
  return typeof SharedArrayBuffer === "function" && window.crossOriginIsolated === true;
}

type LoadOptions = {
  gameUrl: string;
  gameName: string;
  biosUrl: string | null;
  touch: boolean;
  onReady?: () => void;
  onStart?: () => void;
  onError?: () => void;
};

/** Loads EmulatorJS into the element with id="game". Runs once per page; later calls are ignored. */
export function loadEmulator(o: LoadOptions): void {
  const w = window as unknown as EjsWindow;
  if (w.__ejsStarted) return;
  w.__ejsStarted = true;

  const threads = canUseThreads();
  w.EJS_player = "#game";
  w.EJS_core = "psx"; // PCSX ReARMed core
  w.EJS_gameUrl = o.gameUrl;
  w.EJS_gameName = o.gameName;
  w.EJS_biosUrl = o.biosUrl ?? ""; // empty = the core's built-in BIOS replacement
  w.EJS_pathtodata = EJS_DATA;
  w.EJS_color = "#ef4444";
  w.EJS_volume = 0.6;
  w.EJS_threads = threads;
  // Speed defaults; the player's own choices in the emulator's Settings menu take priority.
  w.EJS_defaultOptions = {
    pcsx_rearmed_frameskip_type: "auto",
    ...(threads ? { pcsx_rearmed_gpu_thread_rendering: "async" } : {}),
  };
  if (o.touch) {
    // Our own fullscreen keeps the touch controls visible; the emulator's would hide them.
    w.EJS_Buttons = { fullscreen: false };
  }
  w.EJS_ready = () => o.onReady?.();
  w.EJS_onGameStart = () => o.onStart?.();

  const script = document.createElement("script");
  script.src = `${EJS_DATA}loader.js`;
  script.async = true;
  script.onerror = () => o.onError?.();
  document.body.appendChild(script);
}

/** Presses the emulator's own "Start Game" button. Call inside a tap handler so sound can start. */
export function clickEmulatorStart(): boolean {
  const button = document.querySelector<HTMLElement>("#game .ejs_start_button");
  if (!button) return false;
  button.click();
  return true;
}
