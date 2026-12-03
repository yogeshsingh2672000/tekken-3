import type { Viewport } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import GamePlayer from "@/components/player/GamePlayer";
import { findBios, gameExists, safeDecode, titleFromFile } from "@/lib/library";
import styles from "./play.module.css";

// Game screen: fill the whole display (including under the notch) and never pinch-zoom.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function PlayPage({ params }: PageProps<"/play/[file]">) {
  return (
    <Suspense fallback={<p className={styles.loading}>Loading…</p>}>
      <Player params={params} />
    </Suspense>
  );
}

async function Player({ params }: { params: Promise<{ file: string }> }) {
  const file = safeDecode((await params).file);
  if (!(await gameExists(file))) notFound();

  const bios = await findBios();
  return (
    <GamePlayer
      title={titleFromFile(file)}
      gameUrl={`/rom/${encodeURIComponent(file)}`}
      biosUrl={bios ? `/bios/${encodeURIComponent(bios)}` : null}
    />
  );
}
