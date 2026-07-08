import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HeroSection } from '@/components/landing/hero-section';
import { SIGNUP_HREF, TRIAL_DAYS } from '@/lib/pricing';

describe('HeroSection', () => {
  it('renders a single, non-empty h1', () => {
    render(<HeroSection />);

    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveAccessibleName(/register/i);
  });

  it('has a primary CTA linking to signup, naming the trial length from the single source of truth', () => {
    render(<HeroSection />);

    const cta = screen.getByRole('link', {
      name: new RegExp(`start your ${TRIAL_DAYS}-day free trial`, 'i'),
    });
    expect(cta).toHaveAttribute('href', SIGNUP_HREF);
  });
});
