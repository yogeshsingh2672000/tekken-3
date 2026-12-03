// Starts PS1 Arcade so phones and tablets on the same Wi-Fi can play, protected by a PIN.
//   npm run dev:mobile   -> development server
//   npm run mobile       -> production build (smoother on phones)
import { spawn } from "node:child_process";
import { randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prod = process.argv.includes("--prod");
const port = Number(process.env.PORT) || 3000;

/** A 6-digit PIN kept in .mobile-pin (git-ignored) so phones stay logged in between runs. */
function loadPin() {
  const file = path.join(root, ".mobile-pin");
  if (existsSync(file)) {
    const saved = readFileSync(file, "utf8").trim();
    if (/^\d{6}$/.test(saved)) return saved;
  }
  const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
  writeFileSync(file, `${pin}\n`);
  return pin;
}

// Virtual adapters (WSL, Hyper-V, Docker, VMs) are not reachable from a phone.
const SKIP = /vethernet|wsl|hyper-v|virtualbox|vmware|docker|loopback|pseudo/i;
const VPN = /tailscale|zerotier|vpn|wireguard/i;
const WIFI = /wi-?fi|wlan|wireless|airport|^en0$/i;

function lanAddresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family !== "IPv4" || a.internal || a.address.startsWith("169.254.") || SKIP.test(name)) continue;
      found.push({ name, address: a.address, rank: WIFI.test(name) ? 0 : VPN.test(name) ? 2 : 1 });
    }
  }
  return found.sort((a, b) => a.rank - b.rank);
}

const pin = loadPin();
const addresses = lanAddresses();
if (addresses.length === 0) {
  console.error("\nNo Wi-Fi / network connection found. Connect this PC to Wi-Fi and try again.\n");
  process.exit(1);
}

const urls = addresses.map((a) => `http://${a.address}:${port}`);
const phoneLink = `${urls[0]}/unlock/verify?pin=${pin}`;
const qr = await QRCode.toString(phoneLink, { type: "terminal", small: true });

console.log(`
  PS1 Arcade - phone & tablet mode (${prod ? "production" : "development"})
  ----------------------------------------------------------------
  1. Connect the phone or tablet to the SAME Wi-Fi as this PC.
  2. Scan this QR code with its camera:
${qr}
     ...or open ${urls[0]} and enter PIN ${pin}
${urls.slice(1).map((u) => `     (other network: ${u})`).join("\n")}
  On this PC: http://localhost:${port}  (PIN ${pin})

  Phone can't connect? Windows Security > Firewall & network protection >
  "Allow an app through firewall" > Node.js > tick "Private". If Windows asks, allow Private only.
  Only use this on your home Wi-Fi, never on public, office or cafe Wi-Fi. Stop with Ctrl+C.
`);

const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, prod ? "start" : "dev", "-H", "0.0.0.0", "-p", String(port)], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    MOBILE_PIN: pin,
    MOBILE_URLS: urls.join(","),
    MOBILE_HOSTS: addresses.map((a) => a.address).join(","),
  },
});
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
