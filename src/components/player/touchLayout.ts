import { PS } from "./emulator";
import type { ControlSize } from "./touchSettings";

// Landscape layout for phones and tablets: the game picture is as large as the screen allows,
// and see-through controls float over it along the left and right edges.

export type Rect = { x: number; y: number; w: number; h: number };
export type Insets = { top: number; right: number; bottom: number; left: number };

export type Glyph = "triangle" | "circle" | "cross" | "square";

export type ButtonSpec = {
  id: string;
  label: string; // accessible name
  text?: string; // visible text for pills
  glyphs?: Glyph[]; // visible PlayStation symbols
  inputs: number[]; // emulator inputs pressed together
  rect: Rect;
  shape: "circle" | "pill";
  variant: "face" | "shoulder" | "combo" | "system";
};

export type TouchLayout = {
  game: Rect;
  surfaces: [Rect, Rect]; // touch areas left and right of the game
  dpad: { cx: number; cy: number; r: number };
  buttons: ButtonSpec[];
  menu: Rect;
  unit: number;
};

const SIZE_SCALE: Record<ControlSize, number> = { s: 0.86, m: 1, l: 1.14 };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function computeTouchLayout(
  width: number,
  height: number,
  insets: Insets,
  opts: { size: ControlSize; leftHanded: boolean; combos: boolean },
): TouchLayout {
  const scale = SIZE_SCALE[opts.size];

  // 1. The game fills the screen: the largest 4:3 picture that fits, centred.
  const gameW = Math.min(width, (height * 4) / 3);
  const gameH = (gameW * 3) / 4;
  const game: Rect = { x: (width - gameW) / 2, y: (height - gameH) / 2, w: gameW, h: gameH };

  // Control columns along the screen edges, inside the safe area (notch, corners, home bar).
  // On wide phones they sit mostly over the black side bars; on tablets they overlap the
  // picture, which stays visible through the see-through buttons.
  const colW = clamp(width * 0.2 * scale, 140 * scale, 280 * scale);
  const top = insets.top;
  const bottom = height - insets.bottom;
  const leftCol: Rect = { x: insets.left, y: top, w: colW, h: bottom - top };
  const rightCol: Rect = { x: width - insets.right - colW, y: top, w: colW, h: bottom - top };

  // 2. One size unit for everything, limited by column width and height.
  const u = Math.max(28, Math.min(leftCol.w / 3.15, leftCol.h / 6.4));
  const pad = 0.22 * u;
  const gap = 0.16 * u;
  const pillW = 1.32 * u;
  const shoulderH = 0.7 * u;
  const systemH = 0.6 * u;
  const comboH = 0.72 * u;
  const cxL = leftCol.x + leftCol.w / 2;
  const cxR = rightCol.x + rightCol.w / 2;

  const buttons: ButtonSpec[] = [];
  const pill = (
    id: string,
    label: string,
    inputs: number[],
    x: number,
    y: number,
    w: number,
    h: number,
    variant: ButtonSpec["variant"],
    extra: Partial<ButtonSpec> = {},
  ) => buttons.push({ id, label, inputs, rect: { x, y, w, h }, shape: "pill", variant, ...extra });

  // 3. Shoulder buttons along the top: L2 L1 | game | R1 R2
  const shoulderY = top + pad;
  pill("l2", "L2", [PS.l2], cxL - gap / 2 - pillW, shoulderY, pillW, shoulderH, "shoulder", { text: "L2" });
  pill("l1", "L1", [PS.l1], cxL + gap / 2, shoulderY, pillW, shoulderH, "shoulder", { text: "L1" });
  pill("r1", "R1", [PS.r1], cxR - gap / 2 - pillW, shoulderY, pillW, shoulderH, "shoulder", { text: "R1" });
  pill("r2", "R2", [PS.r2], cxR + gap / 2, shoulderY, pillW, shoulderH, "shoulder", { text: "R2" });

  // 4. Bottom row: [menu][SELECT] | game | [START]
  const systemY = bottom - pad - systemH;
  const menuSize = 0.78 * u;
  const leftGroupW = menuSize + gap + pillW;
  const menu: Rect = { x: cxL - leftGroupW / 2, y: systemY + systemH / 2 - menuSize / 2, w: menuSize, h: menuSize };
  pill("select", "Select", [PS.select], menu.x + menuSize + gap, systemY, pillW, systemH, "system", { text: "SELECT" });
  pill("start", "Start", [PS.start], cxR - pillW / 2, systemY, pillW, systemH, "system", { text: "START" });

  // 5. D-pad and the △○✕□ diamond, vertically centred between the top and bottom rows.
  const regionTop = shoulderY + shoulderH + gap * 1.5;
  const regionBottom = systemY - gap * 1.5;
  const comboBlock = opts.combos ? gap + comboH : 0;
  const clusterCy = (regionTop + regionBottom) / 2 - comboBlock / 2;
  const dpadCx = opts.leftHanded ? cxR : cxL;
  const faceCx = opts.leftHanded ? cxL : cxR;

  const faceD = 1.06 * u;
  const face = (id: string, label: string, glyph: Glyph, input: number, dx: number, dy: number) =>
    buttons.push({
      id,
      label,
      glyphs: [glyph],
      inputs: [input],
      rect: { x: faceCx + dx * u - faceD / 2, y: clusterCy + dy * u - faceD / 2, w: faceD, h: faceD },
      shape: "circle",
      variant: "face",
    });
  face("triangle", "Triangle", "triangle", PS.triangle, 0, -1);
  face("circle", "Circle", "circle", PS.circle, 1, 0);
  face("cross", "Cross", "cross", PS.cross, 0, 1);
  face("square", "Square", "square", PS.square, -1, 0);

  // 6. Two-button shortcuts under the diamond (e.g. punch + kick together).
  if (opts.combos) {
    const comboW = 1.36 * u;
    const comboY = clusterCy + 1.5 * u + gap;
    pill("combo-sx", "Square and Cross together", [PS.square, PS.cross], faceCx - gap / 2 - comboW, comboY, comboW, comboH, "combo", {
      glyphs: ["square", "cross"],
    });
    pill("combo-tc", "Triangle and Circle together", [PS.triangle, PS.circle], faceCx + gap / 2, comboY, comboW, comboH, "combo", {
      glyphs: ["triangle", "circle"],
    });
  }

  return {
    game,
    // Touch areas: each column out to the screen edge. The middle stays free, so tapping the
    // picture still opens the emulator's own toolbar.
    surfaces: [
      { x: 0, y: 0, w: leftCol.x + leftCol.w, h: height },
      { x: rightCol.x, y: 0, w: width - rightCol.x, h: height },
    ],
    dpad: { cx: dpadCx, cy: clusterCy, r: 1.5 * u },
    buttons,
    menu,
    unit: u,
  };
}
