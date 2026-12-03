import { Suspense } from "react";
import { connection } from "next/server";
import QRCode from "qrcode";
import { mobilePin, phoneUrls } from "@/lib/access";
import { findBios, formatSize, GAMES_DIR, BIOS_DIR, listGames } from "@/lib/library";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <header className={styles.hero}>
        <p className={styles.kicker}>Local only · runs at localhost</p>
        <h1 className={styles.title}>PS1 Arcade</h1>
        <p className={styles.lead}>
          Play your own PlayStation discs in the browser. Games are read from a folder on this
          computer — nothing is uploaded or deployed.
        </p>
      </header>

      <Suspense fallback={<p className={styles.muted}>Scanning your games folder…</p>}>
        <Library />
      </Suspense>

      <Suspense fallback={null}>
        <PhoneAccess />
      </Suspense>
    </main>
  );
}

/** How to open the app on a phone or tablet: a QR code in phone mode, otherwise the command to start it. */
async function PhoneAccess() {
  await connection(); // phone-mode details only exist at runtime
  const pin = mobilePin();
  const urls = phoneUrls();

  if (!pin || urls.length === 0) {
    return (
      <section className={styles.phone} aria-labelledby="phone-heading">
        <div className={styles.phoneText}>
          <h2 id="phone-heading" className={styles.sectionTitle}>
            Play on a phone or tablet
          </h2>
          <p className={styles.muted}>
            Stop the server and start it with <code>npm run dev:mobile</code> (or <code>npm run mobile</code> for the
            faster production build). A QR code will appear here for your phone to scan. Phone and PC must be on the
            same Wi-Fi.
          </p>
        </div>
      </section>
    );
  }

  const link = `${urls[0]}/unlock/verify?pin=${pin}`;
  const svg = await QRCode.toString(link, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0b0d12", light: "#ffffff" },
  });

  return (
    <section className={styles.phone} aria-labelledby="phone-heading">
      {/* Generated locally by the qrcode package from our own URL. */}
      <div className={styles.qr} role="img" aria-label="QR code to open PS1 Arcade on a phone" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className={styles.phoneText}>
        <h2 id="phone-heading" className={styles.sectionTitle}>
          Play on a phone or tablet
        </h2>
        <ol className={styles.steps}>
          <li>Connect the phone or tablet to the same Wi-Fi as this PC.</li>
          <li>Scan the QR code with its camera — it logs in automatically.</li>
          <li>
            Or open <code>{urls[0]}</code> and enter PIN <code>{pin}</code>.
          </li>
          <li>Turn it sideways and tap a game. Tip: “Add to Home Screen” gives a true full-screen app.</li>
        </ol>
      </div>
    </section>
  );
}

async function Library() {
  await connection(); // read the folder on every request so newly added games show up
  const [games, bios] = await Promise.all([listGames(), findBios()]);

  return (
    <>
      <section aria-labelledby="library-heading">
        <h2 id="library-heading" className={styles.sectionTitle}>
          Your games <span className={styles.count}>{games.length}</span>
        </h2>

        {games.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No games yet</p>
            <ol className={styles.steps}>
              <li>
                Copy your disc image into <code>{GAMES_DIR}</code>
              </li>
              <li>
                Supported: <code>.bin</code> <code>.iso</code> <code>.img</code> <code>.pbp</code>{" "}
                or a <code>.zip</code>/<code>.7z</code> holding a{" "}
                <code>.bin</code> + <code>.cue</code>
              </li>
              <li>Refresh this page</li>
            </ol>
          </div>
        ) : (
          <ul className={styles.grid}>
            {games.map((game) => (
              <li key={game.file}>
                {/* Plain <a>: a full page load gives the emulator a clean page every time. */}
                <a className={styles.card} href={`/play/${encodeURIComponent(game.file)}`}>
                  <span className={styles.disc} aria-hidden="true" />
                  <span className={styles.cardBody}>
                    <span className={styles.cardTitle}>{game.title}</span>
                    <span className={styles.meta}>
                      {game.format} · {formatSize(game.sizeBytes)}
                    </span>
                  </span>
                  <span className={styles.play}>Play ▶</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.status} aria-label="BIOS status">
        <span className={bios ? styles.dotOk : styles.dotWarn} aria-hidden="true" />
        {bios ? (
          <p>
            BIOS: using <code>{bios}</code>
          </p>
        ) : (
          <p>
            BIOS: none found — using the emulator&apos;s built-in replacement. Most games run fine;
            for best compatibility put your own console&apos;s BIOS dump (e.g.{" "}
            <code>scph5501.bin</code>) in <code>{BIOS_DIR}</code>.
          </p>
        )}
      </section>
    </>
  );
}
