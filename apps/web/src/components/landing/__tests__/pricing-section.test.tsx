import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PricingSection } from '@/components/landing/pricing-section';
import { formattedPricePerSite, TRIAL_DAYS, SIGNUP_HREF } from '@/lib/pricing';

describe('PricingSection', () => {
  it('shows the price per site from the single source of truth, not a hardcoded literal', () => {
    render(<PricingSection />);

    expect(screen.getByText(formattedPricePerSite, { exact: false })).toBeInTheDocument();
  });

  it(`shows the ${TRIAL_DAYS}-day trial length from the single source of truth`, () => {
    render(<PricingSection />);

    expect(screen.getByText(new RegExp(`${TRIAL_DAYS}-day free trial`))).toBeInTheDocument();
  });

  it('links its CTA to the signup route', () => {
    render(<PricingSection />);

    expect(screen.getByRole('link', { name: /start free trial/i })).toHaveAttribute(
      'href',
      SIGNUP_HREF,
    );
  });
});
