import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Home from '@/app/page';

/** Extracts the numeric level (1-6) from every heading element in
 * document order, the same order screen-reader users navigate them in. */
function headingLevelsInDocumentOrder(): number[] {
  return screen.getAllByRole('heading').map((el) => Number(el.tagName.slice(1)));
}

describe('landing page (Home)', () => {
  it('renders exactly one h1', () => {
    render(<Home />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('never skips a heading level (e.g. h1 straight to h3)', () => {
    render(<Home />);

    const levels = headingLevelsInDocumentOrder();
    for (let i = 1; i < levels.length; i++) {
      const jump = levels[i] - levels[i - 1];
      expect(jump).toBeLessThanOrEqual(1);
    }
  });

  it('exposes a Primary navigation landmark in the header', () => {
    render(<Home />);

    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('has a primary CTA in the header linking to /signup with an accessible name', () => {
    render(<Home />);

    const ctas = screen.getAllByRole('link', { name: /start.*free trial/i });
    expect(ctas.some((link) => link.getAttribute('href') === '/signup')).toBe(true);
  });
});
