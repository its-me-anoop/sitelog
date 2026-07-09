'use client';

import { useMemo, useState } from 'react';
import { DEFAULT_TIMEZONE, DEFAULT_WORKING_DAYS, type Weekday } from '@sitelog/core';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { ActionResult } from '@/lib/action-result';

export interface SiteFormValues {
  name: string;
  address: { line1: string; line2: string; city: string; postcode: string; country: string };
  timezone: string;
  workingDays: Weekday[];
  bankHolidayRegion: 'england-and-wales' | 'none';
}

const WEEKDAYS: { value: Weekday; label: string }[] = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

export const DEFAULT_SITE_FORM_VALUES: SiteFormValues = {
  name: '',
  address: { line1: '', line2: '', city: '', postcode: '', country: 'United Kingdom' },
  timezone: DEFAULT_TIMEZONE,
  workingDays: DEFAULT_WORKING_DAYS,
  bankHolidayRegion: 'england-and-wales',
};

export function SiteForm({
  initialValues = DEFAULT_SITE_FORM_VALUES,
  submitLabel,
  onSubmit,
}: {
  initialValues?: SiteFormValues;
  submitLabel: string;
  onSubmit: (values: SiteFormValues) => Promise<ActionResult<unknown>>;
}) {
  const [values, setValues] = useState(initialValues);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timezones = useMemo(() => {
    try {
      return Intl.supportedValuesOf('timeZone');
    } catch {
      return [DEFAULT_TIMEZONE];
    }
  }, []);

  function toggleDay(day: Weekday) {
    setValues((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day].sort(),
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (values.workingDays.length === 0) {
      setError('Select at least one working day.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await onSubmit(values);
      if (!result.ok) {
        setError(result.error.message);
      }
    } catch {
      // A rejected server action must surface, not silently reset the form.
      setError('Something went wrong on our side. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="site-name">Site name</Label>
        <Input
          id="site-name"
          required
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
        />
      </div>

      <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-medium text-text-primary">Address</legend>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="site-address-line1">Address line 1</Label>
          <Input
            id="site-address-line1"
            required
            value={values.address.line1}
            onChange={(e) =>
              setValues((v) => ({ ...v, address: { ...v.address, line1: e.target.value } }))
            }
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="site-address-line2">Address line 2 (optional)</Label>
          <Input
            id="site-address-line2"
            value={values.address.line2}
            onChange={(e) =>
              setValues((v) => ({ ...v, address: { ...v.address, line2: e.target.value } }))
            }
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="site-address-city">City</Label>
          <Input
            id="site-address-city"
            required
            value={values.address.city}
            onChange={(e) =>
              setValues((v) => ({ ...v, address: { ...v.address, city: e.target.value } }))
            }
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="site-address-postcode">Postcode</Label>
          <Input
            id="site-address-postcode"
            required
            value={values.address.postcode}
            onChange={(e) =>
              setValues((v) => ({ ...v, address: { ...v.address, postcode: e.target.value } }))
            }
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="site-address-country">Country</Label>
          <Input
            id="site-address-country"
            required
            value={values.address.country}
            onChange={(e) =>
              setValues((v) => ({ ...v, address: { ...v.address, country: e.target.value } }))
            }
          />
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="site-timezone">Timezone</Label>
        <select
          id="site-timezone"
          value={values.timezone}
          onChange={(e) => setValues((v) => ({ ...v, timezone: e.target.value }))}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {timezones.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-text-primary">Working days</legend>
        <div className="flex flex-wrap gap-3">
          {WEEKDAYS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-1.5 text-sm text-text-secondary">
              <Checkbox
                checked={values.workingDays.includes(value)}
                onCheckedChange={() => toggleDay(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="site-bank-holidays">Bank holiday calendar</Label>
        <select
          id="site-bank-holidays"
          value={values.bankHolidayRegion}
          onChange={(e) =>
            setValues((v) => ({
              ...v,
              bankHolidayRegion: e.target.value as SiteFormValues['bankHolidayRegion'],
            }))
          }
          className="h-8 w-full max-w-xs rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="england-and-wales">England &amp; Wales</option>
          <option value="none">None</option>
        </select>
      </div>

      <Button type="submit" disabled={submitting} className="self-start">
        {submitting ? 'Saving…' : submitLabel}
      </Button>
    </form>
  );
}
