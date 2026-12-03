import { PS } from "./emulator";
import type { ButtonSpec, TouchLayout } from "./touchLayout";

// Turns finger positions into emulator button presses.
// - Any number of fingers at once (multi-touch).
// - A finger that starts on the D-pad stays the D-pad (8 directions, small dead zone),
//   even if it drifts off it.
// - Any other finger presses whatever button it is over and can slide between buttons.
// - The same input pressed by two fingers is only released when both let go.

type Hooks = {
  send(input: number, down: boolean): void; // to the emulator
  buzz(): void; // haptic tick when a new button goes down
};

type Finger = { dpad: boolean; ids: Set<string>; inputs: Set<number> };

const DIRS: Record<string, number> = { up: PS.up, down: PS.down, left: PS.left, right: PS.right };
// 8 sectors of 45°, starting at "right" and going clockwise (screen y points down).
const SECTORS: string[][] = [
  ["right"],
  ["down", "right"],
  ["down"],
  ["down", "left"],
  ["left"],
  ["up", "left"],
  ["up"],
  ["up", "right"],
];

export class TouchInput {
  private layout: TouchLayout | null = null;
  private fingers = new Map<number, Finger>();
  private inputCount = new Map<number, number>();
  private idCount = new Map<string, number>();
  private elements = new Map<string, Element>();
  private haptics = true;

  constructor(private hooks: Hooks) {}

  /** Connects a button's element so it can light up while pressed. */
  register(id: string, el: Element | null) {
    if (el) {
      this.elements.set(id, el);
      el.toggleAttribute("data-on", (this.idCount.get(id) ?? 0) > 0);
    } else {
      this.elements.delete(id);
    }
  }

  setHaptics(on: boolean) {
    this.haptics = on;
  }

  private show(id: string, on: boolean) {
    this.elements.get(id)?.toggleAttribute("data-on", on);
  }

  setLayout(layout: TouchLayout) {
    this.releaseAll();
    this.layout = layout;
  }

  down(pointerId: number, x: number, y: number) {
    if (!this.layout) return;
    const { cx, cy, r } = this.layout.dpad;
    const finger: Finger = { dpad: Math.hypot(x - cx, y - cy) <= r * 1.15, ids: new Set(), inputs: new Set() };
    this.fingers.set(pointerId, finger);
    this.track(finger, x, y);
  }

  move(pointerId: number, x: number, y: number) {
    const finger = this.fingers.get(pointerId);
    if (finger) this.track(finger, x, y);
  }

  up(pointerId: number) {
    const finger = this.fingers.get(pointerId);
    if (!finger) return;
    this.apply(finger, new Set(), new Set());
    this.fingers.delete(pointerId);
  }

  releaseAll() {
    for (const id of [...this.fingers.keys()]) this.up(id);
  }

  private track(finger: Finger, x: number, y: number) {
    const ids = new Set<string>();
    const inputs = new Set<number>();
    if (finger.dpad && this.layout) {
      for (const dir of this.dpadDirections(x, y)) {
        ids.add(`dpad-${dir}`);
        inputs.add(DIRS[dir]);
      }
    } else {
      const button = this.buttonAt(x, y);
      if (button) {
        ids.add(button.id);
        button.inputs.forEach((i) => inputs.add(i));
      }
    }
    this.apply(finger, ids, inputs);
  }

  private dpadDirections(x: number, y: number): string[] {
    const { cx, cy, r } = this.layout!.dpad;
    const dx = x - cx;
    const dy = y - cy;
    if (Math.hypot(dx, dy) < r * 0.2) return [];
    const sector = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    return SECTORS[sector];
  }

  /** The closest button whose (slightly enlarged) touch area contains the point. */
  private buttonAt(x: number, y: number): ButtonSpec | null {
    let best: ButtonSpec | null = null;
    let bestScore = Infinity;
    const slop = (this.layout?.unit ?? 40) * 0.12;
    for (const b of this.layout?.buttons ?? []) {
      const { x: bx, y: by, w, h } = b.rect;
      const dx = x - (bx + w / 2);
      const dy = y - (by + h / 2);
      let score: number;
      if (b.shape === "circle") {
        score = Math.hypot(dx, dy) / (w / 2);
        if (score > 1.2) continue;
      } else {
        const hw = w / 2 + slop;
        const hh = h / 2 + slop;
        if (Math.abs(dx) > hw || Math.abs(dy) > hh) continue;
        score = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
      }
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  private apply(finger: Finger, ids: Set<string>, inputs: Set<number>) {
    let newPress = false;
    for (const id of finger.ids) if (!ids.has(id)) this.bump(this.idCount, id, -1, (on) => this.show(id, on));
    for (const id of ids)
      if (!finger.ids.has(id)) {
        newPress = true;
        this.bump(this.idCount, id, 1, (on) => this.show(id, on));
      }
    for (const i of finger.inputs) if (!inputs.has(i)) this.bump(this.inputCount, i, -1, (on) => this.hooks.send(i, on));
    for (const i of inputs) if (!finger.inputs.has(i)) this.bump(this.inputCount, i, 1, (on) => this.hooks.send(i, on));
    finger.ids = ids;
    finger.inputs = inputs;
    if (newPress && this.haptics) this.hooks.buzz();
  }

  /** Reference-counts presses so two fingers on the same input behave correctly. */
  private bump<K>(counts: Map<K, number>, key: K, delta: 1 | -1, changed: (on: boolean) => void) {
    const before = counts.get(key) ?? 0;
    const after = Math.max(0, before + delta);
    if (after === 0) counts.delete(key);
    else counts.set(key, after);
    if (before === 0 && after > 0) changed(true);
    if (before > 0 && after === 0) changed(false);
  }
}
