import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SiteHeader } from '@/components/landing/site-header';
import { SIGNUP_HREF, LOGIN_HREF } from '@/lib/pricing';

describe('SiteHeader', () => {
  it('exposes a banner landmark', () => {
    render(<SiteHeader />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('exposes a Primary nav landmark', () => {
    render(<SiteHeader />);

    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('has an accessible signup CTA linking to /signup', () => {
    render(<SiteHeader />);

    const cta = screen.getByRole('link', { name: /start free trial/i });
    expect(cta).toHaveAttribute('href', SIGNUP_HREF);
  });

  it('has a login link', () => {
    render(<SiteHeader />);

    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', LOGIN_HREF);
  });
});
