
import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

/** Folder where you drop your own PS1 disc images. */
export const GAMES_DIR = path.join(process.cwd(), "games");
/** Optional folder for your own console BIOS dump. */
export const BIOS_DIR = path.join(process.cwd(), "bios");

/** Disc-image formats EmulatorJS can boot directly (archives are unpacked in the browser). */
const GAME_EXTENSIONS = new Set([".bin", ".iso", ".img", ".pbp", ".zip", ".7z"]);

/** BIOS files the PS1 cores look for, in order of preference (US first, then others). */
const BIOS_PREFERENCE = [
  "scph5501.bin",
  "scph1001.bin",
  "scph7001.bin",
  "scph101.bin",
  "scph5500.bin",
  "scph5502.bin",
  "psxonpsp660.bin",
];

export type Game = {
  file: string;
  title: string;
  format: string;
  sizeBytes: number;
};

/** Turns "Some_Game (USA).chd" into "Some Game (USA)". */
export function titleFromFile(file: string): string {
  return path.parse(file).name.replace(/[_]+/g, " ").trim();
}

/** Only accept a plain file name (no folders, no "..") with an allowed extension. */
function isSafeName(name: string, allowed: Set<string>): boolean {
  if (!name || name !== path.basename(name) || name.startsWith(".")) return false;
  return allowed.has(path.extname(name).toLowerCase());
}

async function listFiles(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isFile()).map((e) => e.name);
  } catch {
    return []; // folder missing -> treat as empty
  }
}

export async function listGames(): Promise<Game[]> {
  const files = (await listFiles(GAMES_DIR)).filter((f) => isSafeName(f, GAME_EXTENSIONS));
  const games = await Promise.all(
    files.map(async (file) => {
      const { size } = await stat(path.join(/*turbopackIgnore: true*/ GAMES_DIR, file));
      return {
        file,
        title: titleFromFile(file),
        format: path.extname(file).slice(1).toUpperCase(),
        sizeBytes: size,
      };
    }),
  );
  return games.sort((a, b) => a.title.localeCompare(b.title));
}

export async function gameExists(file: string): Promise<boolean> {
  if (!isSafeName(file, GAME_EXTENSIONS)) return false;
  try {
    return (await stat(path.join(/*turbopackIgnore: true*/ GAMES_DIR, file))).isFile();
  } catch {
    return false;
  }
}

/** Returns the BIOS file to use, or null to fall back to the core's built-in BIOS replacement. */
export async function findBios(): Promise<string | null> {
  const files = (await listFiles(BIOS_DIR)).filter((f) => isSafeName(f, new Set([".bin"])));
  const byLower = new Map(files.map((f) => [f.toLowerCase(), f]));
  for (const preferred of BIOS_PREFERENCE) {
    const match = byLower.get(preferred);
    if (match) return match;
  }
  return null;
}

/** Streams a file from one of the local folders back to the browser (used by the route handlers). */
export async function serveLocalFile(
  kind: "game" | "bios",
  rawName: string,
  method: "GET" | "HEAD",
): Promise<Response> {
  const dir = kind === "game" ? GAMES_DIR : BIOS_DIR;
  const allowed = kind === "game" ? GAME_EXTENSIONS : new Set([".bin"]);
  const name = safeDecode(rawName);

  if (!isSafeName(name, allowed)) return new Response("Not found", { status: 404 });

  const filePath = path.join(/*turbopackIgnore: true*/ dir, name);
  let size: number;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return new Response("Not found", { status: 404 });
    size = info.size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers = {
    "Content-Type": "application/octet-stream",
    "Content-Length": String(size),
    "Cache-Control": "no-store",
  };
  if (method === "HEAD") return new Response(null, { headers });

  const body = Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream<Uint8Array>;
  return new Response(body, { headers });
}

/** Route params may or may not arrive URL-encoded; decode once, tolerating stray "%" characters. */
export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}
