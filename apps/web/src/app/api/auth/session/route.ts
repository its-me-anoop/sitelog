import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  FirebaseAdminNotConfiguredError,
  getAdminAuth,
  userDoc,
  userOrgsCollection,
} from '@sitelog/firebase-adapter';
import { getCompositionRoot } from '@/lib/composition-root';
import {
  clearSessionCookie,
  getSession,
  mintSessionCookie,
  revokeSessions,
  setSessionCookie,
} from '@/lib/session';
import { recordAuthLogin } from '@/lib/audit/record-auth-login';

/**
 * ARCHITECTURE.md §5/ADR-6: the only place a `users/{uid}` profile doc is
 * created — a normal request, not an `onCreate` Auth trigger, so M1 needs
 * no Cloud Functions. Called by the client right after any successful
 * sign-in (password or magic link).
 */

const bodySchema = z.object({ idToken: z.string().min(1) });

export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  let auth;
  try {
    auth = getAdminAuth();
  } catch (error) {
    if (error instanceof FirebaseAdminNotConfiguredError) {
      return NextResponse.json({ error: 'firebase_not_configured' }, { status: 503 });
    }
    throw error;
  }
  let decoded;
  try {
    decoded = await auth.verifyIdToken(body.data.idToken);
  } catch {
    return NextResponse.json({ error: 'invalid_id_token' }, { status: 401 });
  }

  const { db } = getCompositionRoot();
  const profileRef = userDoc(db, decoded.uid);
  const profileSnap = await profileRef.get();
  if (!profileSnap.exists) {
    await profileRef.set({
      email: decoded.email ?? '',
      displayName: decoded.name ?? '',
      emailVerified: decoded.email_verified ?? false,
      createdAt: new Date(),
    });
  } else {
    await profileRef.set({ emailVerified: decoded.email_verified ?? false }, { merge: true });
  }

  const { cookie, expiresInMs } = await mintSessionCookie(body.data.idToken);
  await setSessionCookie(cookie, expiresInMs);

  // auth.login is org-level (see @sitelog/firebase-adapter's org-level audit
  // chain, collections.ts). A user may belong to several orgs at login
  // time; record the event against every org they're already a member of.
  // Skipped for a brand-new user with no org yet (onboarding creates their
  // first org, which gets its own site.created / org-creation events).
  const orgsSnap = await userOrgsCollection(db, decoded.uid).get();
  await Promise.all(
    orgsSnap.docs.map((orgDoc) =>
      recordAuthLogin({
        orgId: orgDoc.id,
        uid: decoded.uid,
        name: decoded.name ?? decoded.email ?? decoded.uid,
      }),
    ),
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const actor = await getSession();
  if (actor) {
    await revokeSessions(actor.uid);
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
