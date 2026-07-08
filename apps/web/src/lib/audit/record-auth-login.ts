import 'server-only';
import { runOrgAuditedTransaction } from '@sitelog/firebase-adapter';
import { getCompositionRoot } from '@/lib/composition-root';

/**
 * Records `auth.login` (ARCHITECTURE.md §4's launch event-type list) on the
 * org-level audit chain — see @sitelog/firebase-adapter/src/collections.ts
 * for why this is an org-level chain rather than a site-level one. Never
 * throws on failure: a login must never fail because an audit write did —
 * it logs to the server console instead, matching NFR-8's "a failed
 * request must be visible, not silently swallowed" without making the
 * user-facing login flow depend on it.
 */
export async function recordAuthLogin(input: {
  orgId: string;
  uid: string;
  name: string;
}): Promise<void> {
  const deps = getCompositionRoot().auditedTransactionDeps;
  try {
    await runOrgAuditedTransaction(deps, input.orgId, async (_tx, _chainState, timestamp) => ({
      result: undefined,
      event: {
        type: 'auth.login',
        actor: { kind: 'user', id: input.uid, name: input.name },
        payload: { uid: input.uid, at: timestamp.toISOString() },
        description: `${input.name} logged in`,
      },
    }));
  } catch (error) {
    console.error(`recordAuthLogin: failed to append auth.login for org ${input.orgId}`, error);
  }
}
