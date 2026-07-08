"use client";

import { useEffect } from "react";
import { getFirebaseAuth } from "@/lib/firebase-client";

/**
 * NFR-5's 12h expiry with a rolling 1h reissue window
 * (ARCHITECTURE.md §5: "middleware calls /api/auth/session again to mint a
 * fresh 12h cookie from the still-valid underlying refresh token"). Minting
 * needs a fresh Firebase ID token, which only the browser SDK can produce
 * (it holds the refresh token) — so the reissue is driven from here, a
 * client component mounted in the authenticated app shell, rather than
 * from `proxy.ts` itself, which only sees the opaque session cookie.
 *
 * Runs a periodic check well inside the 1h reissue window so an open tab
 * never lets the cookie go stale; `getIdToken()` (no `force`) is a no-op
 * against Firebase's own cache unless the token is near its own ~1h
 * expiry, so this is cheap on every tick.
 */
const CHECK_INTERVAL_MS = 15 * 60 * 1000;

export function SessionReissuer() {
  useEffect(() => {
    const auth = getFirebaseAuth();

    async function reissue() {
      const user = auth.currentUser;
      if (!user) {
        return;
      }
      try {
        const idToken = await user.getIdToken();
        await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });
      } catch {
        // Best-effort — if this fails the cookie simply expires at its
        // original 12h mark and the user is redirected to /login.
      }
    }

    const interval = setInterval(reissue, CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  return null;
}
