'use client';

import { useRouter } from 'next/navigation';
import type { Site } from '@sitelog/core';
import { SiteForm } from '@/components/sites/site-form';
import { updateSite } from '@/actions/sites/updateSite';

export function EditSiteForm({
  orgId,
  siteId,
  site,
}: {
  orgId: string;
  siteId: string;
  site: Site;
}) {
  const router = useRouter();
  return (
    <SiteForm
      submitLabel="Save changes"
      initialValues={{
        name: site.name,
        address: {
          line1: site.address.line1,
          line2: site.address.line2 ?? '',
          city: site.address.city,
          postcode: site.address.postcode,
          country: site.address.country,
        },
        timezone: site.timezone,
        workingDays: site.workingDays,
        bankHolidayRegion: site.bankHolidayRegion,
      }}
      onSubmit={async (values) => {
        const result = await updateSite({ orgId, siteId, ...values });
        if (result.ok) {
          router.push(`/org/${orgId}/sites`);
          router.refresh();
        }
        return result;
      }}
    />
  );
}
