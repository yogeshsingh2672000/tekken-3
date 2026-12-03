"use client";

import { useSearchParams } from "next/navigation";
import styles from "./unlock.module.css";

export default function UnlockForm() {
  const params = useSearchParams();
  const error = params.get("error");
  const next = params.get("next") ?? "/";

  return (
    <form className={styles.form} method="post" action="/unlock/verify">
      <input type="hidden" name="next" value={next} />
      <input
        className={styles.pin}
        name="pin"
        aria-label="PIN"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        autoComplete="one-time-code"
        placeholder="••••••"
        required
        autoFocus
      />
      {error && (
        <p className={styles.error} role="alert">
          {error === "locked"
            ? "Too many wrong tries. Wait 10 minutes, then try again."
            : "Wrong PIN. Check the terminal on the PC and try again."}
        </p>
      )}
      <button className={styles.submit} type="submit">
        Unlock
      </button>
    </form>
  );
}
