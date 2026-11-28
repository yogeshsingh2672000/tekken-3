# PS1 Arcade (local only)

A small Next.js app for playing **your own** PlayStation games in the browser on this computer. It uses [EmulatorJS](https://emulatorjs.org) (open source, PCSX ReARMed core).

The server only listens on `127.0.0.1`, so other devices on your network can't reach it.

## Run it

```bash
npm install          # first time only
npm run dev          # then open http://localhost:3000
```

Or run the faster production build:

```bash
npm run build
npm start            # http://localhost:3000
```

## Add a game

1. Copy your disc image into `games/`. Use `.bin`, `.iso`, `.img`, `.pbp`, or a `.zip`/`.7z` containing `.bin` + `.cue`.
2. Optional: put your own BIOS dump in `bios/` (see `bios/README.md`).
3. Refresh the home page and click **Play**.

## Playing

- Click **Start Game**.
- Click the 🎮 icon in the emulator toolbar to see or remap keyboard and gamepad controls.
- A USB or Bluetooth gamepad is detected automatically once you press a button.
- Save and load states, take screenshots and go fullscreen from the toolbar. Save states live in your browser's storage.
- The first launch downloads the emulator core from `cdn.emulatorjs.org`, so you need an internet connection. The game file itself is never sent anywhere; it goes only from this folder to your own browser.

## How it works

| Path | What it does |
| --- | --- |
| `src/app/page.tsx` | Lists the files in `games/` |
| `src/app/play/[file]/page.tsx` | Player page |
| `src/components/Emulator.tsx` | Starts EmulatorJS in the page |
| `src/app/rom/[name]/route.ts` | Streams a game file from `games/` to the browser |
| `src/app/bios/[name]/route.ts` | Streams a BIOS file from `bios/` to the browser |
| `src/lib/library.ts` | Folder scanning and file streaming (only plain file names with allowed extensions are served) |
