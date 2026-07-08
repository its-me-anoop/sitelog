'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import type { Site } from '@sitelog/core';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { retireSite } from '@/actions/sites/retireSite';

export function SitesTable({
  orgId,
  sites,
  canManage,
}: {
  orgId: string;
  sites: Site[];
  canManage: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [retiringId, setRetiringId] = useState<string | null>(null);

  function handleRetire(siteId: string, name: string) {
    if (
      !window.confirm(
        `Retire "${name}"? It will be hidden from the sites list by default and become read-only.`,
      )
    ) {
      return;
    }
    setError(null);
    setRetiringId(siteId);
    startTransition(async () => {
      const result = await retireSite({ orgId, siteId });
      if (!result.ok) {
        setError(result.error.message);
      }
      setRetiringId(null);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="rounded-2xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Status</TableHead>
              {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sites.map((site) => (
              <TableRow key={site.id}>
                <TableCell className="font-medium text-text-primary">
                  {canManage ? (
                    <Link
                      href={`/org/${orgId}/sites/${site.id}/edit`}
                      className="underline-offset-4 hover:underline"
                    >
                      {site.name}
                    </Link>
                  ) : (
                    site.name
                  )}
                </TableCell>
                <TableCell className="text-text-secondary">
                  {site.address.city}, {site.address.postcode}
                </TableCell>
                <TableCell>
                  <Badge variant={site.retired ? 'outline' : 'secondary'}>
                    {site.retired ? 'Retired' : 'Active'}
                  </Badge>
                </TableCell>
                {canManage ? (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        render={<Link href={`/org/${orgId}/sites/${site.id}/edit`}>Edit</Link>}
                      />
                      {!site.retired ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending && retiringId === site.id}
                          onClick={() => handleRetire(site.id, site.name)}
                        >
                          {pending && retiringId === site.id ? 'Retiring…' : 'Retire'}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
