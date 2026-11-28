import { Suspense } from "react";
import { notFound } from "next/navigation";
import Emulator from "@/components/Emulator";
import { findBios, gameExists, safeDecode, titleFromFile } from "@/lib/library";
import styles from "./play.module.css";

export default function PlayPage({ params }: PageProps<"/play/[file]">) {
  return (
    <main className={styles.main}>
      <Suspense fallback={<p className={styles.muted}>Loading…</p>}>
        <Player params={params} />
      </Suspense>
    </main>
  );
}

async function Player({ params }: { params: Promise<{ file: string }> }) {
  const file = safeDecode((await params).file);
  if (!(await gameExists(file))) notFound();

  const bios = await findBios();
  const title = titleFromFile(file);

  return (
    <>
      <header className={styles.bar}>
        {/* Plain <a> on purpose: a full reload shuts the emulator (and its audio) down cleanly. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={styles.back} href="/">
          ← Library
        </a>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.hint}>
          Press <strong>Start Game</strong>, then the 🎮 icon in the toolbar to see or change keys.
          Gamepads work too.
        </p>
      </header>

      <Emulator
        gameUrl={`/rom/${encodeURIComponent(file)}`}
        gameName={title}
        biosUrl={bios ? `/bios/${encodeURIComponent(bios)}` : null}
      />
    </>
  );
}
