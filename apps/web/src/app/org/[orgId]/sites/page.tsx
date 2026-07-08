import type { Metadata } from 'next';
import Link from 'next/link';
import { getCompositionRoot } from '@/lib/composition-root';
import { authorize } from '@/lib/authorize';
import { Button } from '@/components/ui/button';
import { SitesTable } from '@/components/sites/sites-table';

export const metadata: Metadata = { title: 'Sites — SiteLog' };

export default async function SitesPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ showRetired?: string }>;
}) {
  const { orgId } = await params;
  const { showRetired } = await searchParams;
  const { sites } = getCompositionRoot();
  const [allSites, canManage] = await Promise.all([
    sites.listByOrg(orgId),
    authorize(orgId, 'sites.manage'),
  ]);

  const visibleSites = showRetired === '1' ? allSites : allSites.filter((site) => !site.retired);
  const retiredCount = allSites.filter((site) => site.retired).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-text-primary">Sites</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Every site your organisation logs compliance checks for.
          </p>
        </div>
        {canManage.allowed ? (
          <Button render={<Link href={`/org/${orgId}/sites/new`}>Add site</Link>} />
        ) : null}
      </div>

      {visibleSites.length === 0 && showRetired !== '1' ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-text-primary">No sites yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-text-secondary">
            Add your first site to start scheduling checks — working days, bank holidays and
            closures decide when checks fall due.
          </p>
          {canManage.allowed ? (
            <Button
              className="mt-4"
              render={<Link href={`/org/${orgId}/sites/new`}>Add your first site</Link>}
            />
          ) : null}
        </div>
      ) : (
        <SitesTable orgId={orgId} sites={visibleSites} canManage={canManage.allowed} />
      )}

      {retiredCount > 0 ? (
        <Link
          href={showRetired === '1' ? `/org/${orgId}/sites` : `/org/${orgId}/sites?showRetired=1`}
          className="text-sm font-medium text-brand-600 underline underline-offset-4"
        >
          {showRetired === '1'
            ? 'Hide retired sites'
            : `Show ${retiredCount} retired site${retiredCount === 1 ? '' : 's'}`}
        </Link>
      ) : null}
    </div>
  );
}
