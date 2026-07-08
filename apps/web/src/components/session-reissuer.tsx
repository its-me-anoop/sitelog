'use client';

import { useEffect } from 'react';
import { getFirebaseAuth } from '@/lib/firebase-client';

/**
 * NFR-5's 12h *idle* expiry with a rolling reissue window
 * (ARCHITECTURE.md §5): minting a fresh session cookie needs a fresh
 * Firebase ID token, which only the browser SDK can produce (it holds the
 * refresh token) — so the reissue is driven from here, a client component
 * mounted in the authenticated app shell, rather than from `proxy.ts`,
 * which only sees the opaque session cookie.
 *
 * The reissue is gated on real user activity: we record the last
 * pointer/keyboard interaction (and tab-visibility return) and skip the
 * reissue when the user hasn't interacted within IDLE_CUTOFF_MS. An
 * unattended tab on a shared workstation therefore stops refreshing and
 * the cookie lapses at its 12h mark — a walked-away session cannot keep
 * itself alive indefinitely (security audit finding H1).
 */
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const IDLE_CUTOFF_MS = 60 * 60 * 1000;

export function SessionReissuer() {
  useEffect(() => {
    const auth = getFirebaseAuth();
    let lastInteractionAt = Date.now();

    function recordInteraction() {
      lastInteractionAt = Date.now();
    }
    function onVisibilityChange() {
      // Returning to the tab counts as activity; going hidden does not.
      if (document.visibilityState === 'visible') {
        recordInteraction();
      }
    }

    window.addEventListener('pointerdown', recordInteraction, { passive: true });
    window.addEventListener('keydown', recordInteraction, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    async function reissue() {
      const user = auth.currentUser;
      if (!user) {
        return;
      }
      const idleFor = Date.now() - lastInteractionAt;
      if (idleFor >= IDLE_CUTOFF_MS || document.visibilityState !== 'visible') {
        // Idle or backgrounded: let the cookie run down to its 12h expiry.
        return;
      }
      try {
        const idToken = await user.getIdToken();
        await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
      } catch {
        // Best-effort — if this fails the cookie simply expires at its
        // original 12h mark and the user is redirected to /login.
      }
    }

    const interval = setInterval(reissue, CHECK_INTERVAL_MS);
    return () => {
      clearInterval(interval);
      window.removeEventListener('pointerdown', recordInteraction);
      window.removeEventListener('keydown', recordInteraction);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return null;
}
