import type { Metadata } from 'next';
import { NewSiteForm } from './new-site-form';

export const metadata: Metadata = { title: 'Add a site — SiteLog' };

export default async function NewSitePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Add a site</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Working days and bank holidays decide when checks fall due.
      </p>
      <div className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <NewSiteForm orgId={orgId} />
      </div>
    </div>
  );
}
