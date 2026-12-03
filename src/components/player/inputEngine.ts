import { PS } from "./emulator";
import type { ButtonSpec, Rect, TouchLayout } from "./touchLayout";

// Turns finger positions into emulator button presses.
// - Any number of fingers at once (multi-touch).
// - A finger that starts in the D-pad area stays the D-pad (8 directions, small dead zone,
//   slightly wider diagonals), even if it drifts away.
// - A finger that starts on the 2×2 action pad stays on the pad: its position picks one
//   button, two neighbouring buttons (between them) or all four (centre) - so one thumb can
//   play any combination, and rolling the thumb across the pad works like on an arcade stick.
// - Any other finger presses whatever button it is over and can slide between buttons.
// - Inputs pressed together go out in the same call, so the game sees them in the same frame.
// - The same input pressed by two fingers is only released when both let go.

type Hooks = {
  send(input: number, down: boolean): void; // to the emulator
  buzz(): void; // haptic tick when a new button goes down
};

type Finger = { kind: "dpad" | "pad" | "buttons"; ids: Set<string>; inputs: Set<number> };

const DIRS: Record<string, number> = { up: PS.up, down: PS.down, left: PS.left, right: PS.right };
const inRect = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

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

  setLayout(layout: TouchLayout) {
    this.releaseAll();
    this.layout = layout;
  }

  down(pointerId: number, x: number, y: number) {
    const L = this.layout;
    if (!L) return;
    let kind: Finger["kind"] = "buttons";
    if (!this.buttonAt(x, y)) {
      const { cx, cy, r } = L.dpad;
      if (L.pad && this.nearPad(x, y, 1.12)) kind = "pad";
      else if (inRect(L.dpadArea, x, y) || Math.hypot(x - cx, y - cy) <= r * 1.15) kind = "dpad";
    }
    const finger: Finger = { kind, ids: new Set(), inputs: new Set() };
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
    if (finger.kind === "dpad") {
      for (const dir of this.dpadDirections(x, y)) {
        ids.add(`dpad-${dir}`);
        inputs.add(DIRS[dir]);
      }
    } else if (finger.kind === "pad") {
      this.padZone(x, y, ids, inputs);
    } else {
      const button = this.buttonAt(x, y);
      if (button) {
        ids.add(button.id);
        button.inputs.forEach((i) => inputs.add(i));
      } else if (this.layout?.pad && this.nearPad(x, y, 1)) {
        this.padZone(x, y, ids, inputs); // slid from a shortcut onto the pad
      }
    }
    this.apply(finger, ids, inputs);
  }

  /** 8 directions. Diagonals get 50° each and straight directions 40°: fighting games lean on diagonals. */
  private dpadDirections(x: number, y: number): string[] {
    const { cx, cy, r } = this.layout!.dpad;
    const dx = x - cx;
    const dy = y - cy;
    if (Math.hypot(dx, dy) < r * 0.2) return [];
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360; // 0 = right, 90 = down (screen y)
    const near = (c: number) => Math.abs(((deg - c + 540) % 360) - 180) <= 20;
    if (near(0)) return ["right"];
    if (near(90)) return ["down"];
    if (near(180)) return ["left"];
    if (near(270)) return ["up"];
    if (deg < 90) return ["down", "right"];
    if (deg < 180) return ["down", "left"];
    if (deg < 270) return ["up", "left"];
    return ["up", "right"];
  }

  private nearPad(x: number, y: number, factor: number): boolean {
    const p = this.layout?.pad;
    if (!p) return false;
    const half = (p.size / 2) * factor;
    return Math.abs(x - p.cx) <= half && Math.abs(y - p.cy) <= half;
  }

  /** Which pad buttons a point presses: one (corner), two (between neighbours) or four (centre). */
  private padZone(x: number, y: number, ids: Set<string>, inputs: Set<number>) {
    const p = this.layout!.pad!;
    const half = p.size / 2;
    const nx = (x - p.cx) / half;
    const ny = (y - p.cy) / half;
    const cols = nx < -p.seam ? ["l"] : nx > p.seam ? ["r"] : ["l", "r"];
    const rows = ny < -p.seam ? ["t"] : ny > p.seam ? ["b"] : ["t", "b"];
    for (const cell of p.cells) {
      if (cols.includes(cell.col) && rows.includes(cell.row)) {
        ids.add(cell.id);
        inputs.add(cell.input);
      }
    }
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

  private show(id: string, on: boolean) {
    this.elements.get(id)?.toggleAttribute("data-on", on);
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
