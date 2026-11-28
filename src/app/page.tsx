import { Suspense } from "react";
import { connection } from "next/server";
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
    </main>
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
