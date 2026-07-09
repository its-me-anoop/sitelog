'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createOrganisation } from '@/actions/organisations/createOrganisation';
import { createSite } from '@/actions/sites/createSite';
import { SiteForm } from '@/components/sites/site-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

/** ORG-2's two-step onboarding: organisation, then its first site. Each
 * step is its own server action / transaction (see createOrganisation.ts,
 * createSite.ts) — there is no single mega-transaction spanning both,
 * since the user makes two separate decisions across two screens. */
export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<'org' | 'site'>('org');
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgName, setOrgName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOrgSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await createOrganisation({ name: orgName });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setOrgId(result.data.orgId);
      setStep('site');
    } catch {
      // A rejected server action (network failure, unhandled server error)
      // must surface — without this the form silently resets (RBAC-9's
      // "never silent" spirit applies to failures too).
      setError('Something went wrong on our side. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (step === 'org') {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8">
        <p className="text-sm font-medium text-brand-600">Step 1 of 2</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary">
          Name your organisation
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          This is the account your sites and team will live under.
        </p>

        <form onSubmit={handleOrgSubmit} className="mt-6 flex flex-col gap-4" noValidate>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="org-name">Organisation name</Label>
            <Input
              id="org-name"
              required
              minLength={2}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting} className="self-start">
            {submitting ? 'Creating…' : 'Continue'}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-8">
      <p className="text-sm font-medium text-brand-600">Step 2 of 2</p>
      <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary">
        Add your first site
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        Working days and the bank holiday calendar decide when checks are due later on — you can
        change these any time.
      </p>

      <div className="mt-6">
        <SiteForm
          submitLabel="Finish setup"
          onSubmit={async (values) => {
            if (!orgId) {
              return {
                ok: false,
                error: { code: 'unexpected', message: 'Missing organisation.' },
              } as const;
            }
            const result = await createSite({ orgId, ...values });
            if (result.ok) {
              router.push(`/org/${orgId}/sites`);
              router.refresh();
            }
            return result;
          }}
        />
      </div>
    </div>
  );
}
