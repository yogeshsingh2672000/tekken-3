# PS1 Arcade (local only)

A small Next.js app for playing **your own** PlayStation games in the browser: on this PC, and on phones and tablets on your home Wi-Fi. It uses [EmulatorJS](https://emulatorjs.org) (open source, PCSX ReARMed core).

By default the server only listens on `127.0.0.1`, so other devices can't reach it. Phone & tablet mode opens it to your Wi-Fi only, behind a PIN.

## Run it on this PC

```bash
npm install          # first time only
npm run dev          # then open http://localhost:3000
```

Or run the faster production build:

```bash
npm run build
npm start            # http://localhost:3000
```

## Play on a phone or tablet

```bash
npm run dev:mobile   # development server, reachable from your Wi-Fi
npm run mobile       # production build (smoother on phones)
```

1. Stop any running `npm run dev` first, since both use port 3000.
2. Connect the phone or tablet to the **same Wi-Fi** as the PC.
3. Scan the QR code printed in the terminal (it is also shown on the PC's home page). It logs the device in automatically.
   - Or open the printed address (e.g. `http://192.168.1.20:3000`) and enter the 6-digit PIN.
   - The PIN is kept in `.mobile-pin` (git-ignored). Delete that file to get a new PIN, which logs every device out.
4. Turn the device sideways and tap a game, then **Tap to play**.

**Where it works:** any phone or tablet with a recent browser (Chrome, Safari, Samsung Internet, Edge). The game screen is landscape only; holding the device upright shows a "turn your device sideways" screen and pauses the game.

**Full screen:**

- Android phones and tablets, iPad: tapping **Tap to play** goes full screen. Android also locks to landscape.
- iPhone: Safari can't make a web page fully full screen. Tap Share → **Add to Home Screen**, then open PS1 Arcade from the home screen. It opens without Safari's address bar. The first time, you enter the PIN again, because home-screen apps on iPhone keep separate cookies.

**On-screen controls** (see-through, so the game shows behind them). They are built so every button combination works with just two thumbs: the left thumb steers, the right thumb plays any combination of buttons.

```
 Right thumb: the 2×2 "Fighting" pad        corner          -> one button
   ┌────┬────┐                              between two     -> both together
   │ □  │ △  │                              centre          -> all four
   ├────┼────┤
   │ ✕  │ ○  │   [□+○] [△+✕]  <- shortcut buttons (the two diagonal pairs)
   └────┴────┘
```

| Control | What it does |
| --- | --- |
| D-pad (left) | 8 directions with extra-wide diagonals. The whole left side steers it, out to the screen edge, so your thumb can't miss |
| 2×2 pad (right) | Corner = one button; on a **+** between two buttons = both; centre = all four. Roll your thumb across for quick sequences |
| Shortcut buttons | Default □+○ and △+✕ (the pairs the pad can't reach). Change each to any combination, even 3 or 4 buttons, in the pause menu |
| L1 L2 / R1 R2 | Shoulder buttons along the top |
| SELECT / START | Bottom corners |
| ❚❚ (bottom left) | Pause menu: resume, quick save/load, full screen, exit, control settings |

Everything a combo needs reaches the game in the same frame, and nothing adds delay. Shortcuts never play moves for you: they only press buttons together while you hold them, so timing stays in your hands. A thumb that starts on the pad stays on the pad even if it drifts, so it never presses R1 or START by accident.

In the pause menu you can switch between **Fighting 2×2** and **Classic ◇** buttons and set the **combo zone** (how wide the "press both" strips are: narrow, normal or wide). You can also edit the shortcuts, change the button size, make the buttons more or less see-through, swap sides (left-handed), turn vibration on or off (Android) or hide the controls if a Bluetooth controller is paired. These settings are remembered on each device. Tap the game picture itself for the emulator's own toolbar (more settings, FPS counter).

**If the phone can't connect:**

- Check that both devices are on the same Wi-Fi. Some routers have "guest" networks that block devices from seeing each other.
- Windows Firewall: open Windows Security → Firewall & network protection → **Allow an app through firewall** → Node.js → tick **Private** (your home network).
- Only use phone mode on your own home Wi-Fi. On office, cafe or other shared Wi-Fi, anyone on that network could reach the PIN page.

**Speed on phones:** auto frame-skip is always on. The multi-core speed mode needs HTTPS, which plain home Wi-Fi addresses don't have, so on phones it runs without it. Newer phones handle PS1 games fine either way. `npm run mobile` (production build) is smoother than `dev:mobile`.

## Add a game

1. Copy your disc image into `games/`. Use `.bin`, `.iso`, `.img`, `.pbp`, or a `.zip`/`.7z` containing `.bin` + `.cue`.
2. Optional: put your own BIOS dump in `bios/` (see `bios/README.md`).
3. Refresh the home page and click **Play**.

## Playing on the PC

- Click **Start Game**.
- Click the 🎮 icon in the emulator toolbar to see or remap keyboard and gamepad controls.
- A USB or Bluetooth gamepad is detected automatically once you press a button.
- Save and load states, take screenshots and go fullscreen from the toolbar. Save states live in your browser's storage.
- The first launch downloads the emulator core from `cdn.emulatorjs.org`, so you need an internet connection. The game file itself is never sent anywhere: it only goes from this folder to your own devices.

## How it works

| Path | What it does |
| --- | --- |
| `src/app/page.tsx` | Lists the files in `games/`; shows the phone QR code in phone mode |
| `src/app/play/[file]/page.tsx` | Player page |
| `src/components/player/GamePlayer.tsx` | Picks the desktop player or the touch player (add `?touch=1` / `?touch=0` to force one) |
| `src/components/player/DesktopPlayer.tsx` | PC layout (unchanged) |
| `src/components/player/TouchPlayer.tsx` | Phone/tablet: full screen, landscape, start/rotate screens, pause menu |
| `src/components/player/touchLayout.ts` | Where the game picture and every button go for a given screen size |
| `src/components/player/inputEngine.ts` | Turns finger positions into PlayStation button presses (multi-touch, sliding, combos) |
| `src/components/player/TouchControls.tsx` | Draws the see-through controls and feeds touches to the input engine |
| `src/components/player/emulator.ts` | Loads EmulatorJS and its settings |
| `scripts/mobile.mjs` | Phone & tablet mode: finds the Wi-Fi address, PIN, QR code, starts Next.js on the network |
| `src/proxy.ts`, `src/app/unlock/` | PIN check in phone mode (cookie, brute-force brake) |
| `src/app/rom/[name]/route.ts` | Streams a game file from `games/` to the browser |
| `src/app/bios/[name]/route.ts` | Streams a BIOS file from `bios/` to the browser |
| `src/lib/library.ts` | Folder scanning and file streaming (only plain file names with allowed extensions are served) |
| `src/app/manifest.ts`, `src/app/icon.tsx` | "Add to Home Screen" support and app icon |
