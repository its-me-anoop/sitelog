import { redirect } from 'next/navigation';

/** Org home — M1 has no dashboard yet (M2+ per ARCHITECTURE.md scope
 * note), so the org root sends members straight to their sites. */
export default async function OrgHomePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  redirect(`/org/${orgId}/sites`);
}
