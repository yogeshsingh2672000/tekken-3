import type { Metadata } from "next";
import { Suspense } from "react";
import UnlockForm from "./UnlockForm";
import styles from "./unlock.module.css";

export const metadata: Metadata = { title: "Enter PIN · PS1 Arcade" };

export default function UnlockPage() {
  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <p className={styles.kicker}>Phone &amp; tablet mode</p>
        <h1 className={styles.title}>Enter PIN</h1>
        <p className={styles.lead}>
          The 6-digit PIN is shown in the terminal on the PC running PS1 Arcade. Scanning the QR code
          there logs you in automatically.
        </p>
        <Suspense fallback={null}>
          <UnlockForm />
        </Suspense>
      </div>
    </main>
  );
}
