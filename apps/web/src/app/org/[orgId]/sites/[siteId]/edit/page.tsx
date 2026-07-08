import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCompositionRoot } from '@/lib/composition-root';
import { EditSiteForm } from './edit-site-form';

export const metadata: Metadata = { title: 'Edit site — SiteLog' };

export default async function EditSitePage({
  params,
}: {
  params: Promise<{ orgId: string; siteId: string }>;
}) {
  const { orgId, siteId } = await params;
  const { sites } = getCompositionRoot();
  const site = await sites.getById(orgId, siteId);
  if (!site) {
    notFound();
  }

  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Edit {site.name}</h1>
      <div className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <EditSiteForm orgId={orgId} siteId={siteId} site={site} />
      </div>
    </div>
  );
}
