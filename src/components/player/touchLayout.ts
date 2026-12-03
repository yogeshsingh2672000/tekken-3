import { GLYPH_INPUT, PS } from "./emulator";
import type { ButtonStyle, ChordZone, ControlSize } from "./touchSettings";
import type { Glyph } from "./types";

// Landscape layout for phones and tablets: the game picture is as large as the screen allows,
// and see-through controls float over it along the left and right edges.

export type { Glyph };
export type Rect = { x: number; y: number; w: number; h: number };
export type Insets = { top: number; right: number; bottom: number; left: number };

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

/**
 * 2×2 action pad for two-thumb fighting play:
 *   □ △      corner          -> that button
 *   ✕ ○      between two     -> both
 *            centre          -> all four
 */
export type ChordPad = {
  cx: number;
  cy: number;
  size: number;
  /** half-width of the "press both" strips, as a fraction of half the pad size */
  seam: number;
  cells: { id: string; glyph: Glyph; input: number; rect: Rect; row: "t" | "b"; col: "l" | "r" }[];
};

export type TouchLayout = {
  game: Rect;
  surfaces: [Rect, Rect]; // touch areas along the left and right edges
  dpad: { cx: number; cy: number; r: number };
  /** Any touch here (not on another button) steers the D-pad, so the thumb can't miss it. */
  dpadArea: Rect;
  pad: ChordPad | null; // fighting style
  buttons: ButtonSpec[];
  menu: Rect;
  unit: number;
};

export type LayoutOptions = {
  size: ControlSize;
  leftHanded: boolean;
  buttonStyle: ButtonStyle;
  chordZone: ChordZone;
  combos: boolean;
  shortcuts: Glyph[][];
};

const SIZE_SCALE: Record<ControlSize, number> = { s: 0.86, m: 1, l: 1.14 };
const SEAM: Record<ChordZone, number> = { narrow: 0.14, normal: 0.2, wide: 0.28 };
const GLYPH_NAME: Record<Glyph, string> = { triangle: "Triangle", circle: "Circle", cross: "Cross", square: "Square" };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function computeTouchLayout(width: number, height: number, insets: Insets, opts: LayoutOptions): TouchLayout {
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

  // 5. D-pad and action buttons, vertically centred between the top and bottom rows.
  const regionTop = shoulderY + shoulderH + gap * 1.5;
  const regionBottom = systemY - gap * 1.5;
  const shortcuts = opts.combos ? opts.shortcuts.slice(0, 2).filter((s) => s.length > 0) : [];
  const comboBlock = shortcuts.length > 0 ? gap + comboH : 0;
  const clusterCy = (regionTop + regionBottom) / 2 - comboBlock / 2;
  const dpadOnRight = opts.leftHanded;
  const dpadCx = dpadOnRight ? cxR : cxL;
  const faceCx = dpadOnRight ? cxL : cxR;

  let chordPad: ChordPad | null = null;
  if (opts.buttonStyle === "fighting") {
    // 2×2 pad in fighting-game order: □ △ on top, ✕ ○ below.
    const size = 2.9 * u;
    const cellGap = 0.1 * u;
    const cell = (size - cellGap) / 2;
    const x0 = faceCx - size / 2;
    const y0 = clusterCy - size / 2;
    const make = (glyph: Glyph, row: "t" | "b", col: "l" | "r") => ({
      id: `pad-${glyph}`,
      glyph,
      input: GLYPH_INPUT[glyph],
      row,
      col,
      rect: { x: col === "l" ? x0 : x0 + cell + cellGap, y: row === "t" ? y0 : y0 + cell + cellGap, w: cell, h: cell },
    });
    chordPad = {
      cx: faceCx,
      cy: clusterCy,
      size,
      seam: SEAM[opts.chordZone],
      cells: [make("square", "t", "l"), make("triangle", "t", "r"), make("cross", "b", "l"), make("circle", "b", "r")],
    };
  } else {
    // Classic ◇ diamond.
    const faceD = 1.06 * u;
    const face = (glyph: Glyph, dx: number, dy: number) =>
      buttons.push({
        id: glyph,
        label: GLYPH_NAME[glyph],
        glyphs: [glyph],
        inputs: [GLYPH_INPUT[glyph]],
        rect: { x: faceCx + dx * u - faceD / 2, y: clusterCy + dy * u - faceD / 2, w: faceD, h: faceD },
        shape: "circle",
        variant: "face",
      });
    face("triangle", 0, -1);
    face("circle", 1, 0);
    face("cross", 0, 1);
    face("square", -1, 0);
  }

  // 6. Shortcut buttons under the action buttons: each presses its buttons in the same frame.
  if (shortcuts.length > 0) {
    const comboW = 1.36 * u;
    const comboY = clusterCy + 1.5 * u + gap;
    const xs = shortcuts.length === 1 ? [faceCx - comboW / 2] : [faceCx - gap / 2 - comboW, faceCx + gap / 2];
    shortcuts.forEach((glyphs, i) =>
      pill(
        `shortcut-${i + 1}`,
        glyphs.map((g) => GLYPH_NAME[g]).join(" and ") + " together",
        glyphs.map((g) => GLYPH_INPUT[g]),
        xs[i],
        comboY,
        comboW,
        comboH,
        "combo",
        { glyphs },
      ),
    );
  }

  // The whole D-pad column between the top and bottom rows (out to the screen edge) steers the D-pad.
  const dpadArea: Rect = dpadOnRight
    ? { x: rightCol.x, y: regionTop, w: width - rightCol.x, h: regionBottom - regionTop }
    : { x: 0, y: regionTop, w: leftCol.x + leftCol.w, h: regionBottom - regionTop };

  return {
    game,
    // Touch areas: each column out to the screen edge. The middle stays free, so tapping the
    // picture still opens the emulator's own toolbar.
    surfaces: [
      { x: 0, y: 0, w: leftCol.x + leftCol.w, h: height },
      { x: rightCol.x, y: 0, w: width - rightCol.x, h: height },
    ],
    dpad: { cx: dpadCx, cy: clusterCy, r: 1.5 * u },
    dpadArea,
    pad: chordPad,
    buttons,
    menu,
    unit: u,
  };
}
