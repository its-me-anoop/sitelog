"use client";

import { useRouter } from "next/navigation";
import { SiteForm } from "@/components/sites/site-form";
import { createSite } from "@/actions/sites/createSite";

export function NewSiteForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  return (
    <SiteForm
      submitLabel="Add site"
      onSubmit={async (values) => {
        const result = await createSite({ orgId, ...values });
        if (result.ok) {
          router.push(`/org/${orgId}/sites`);
          router.refresh();
        }
        return result;
      }}
    />
  );
}
