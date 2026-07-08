import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FaqSection } from '@/components/landing/faq-section';

describe('FaqSection', () => {
  it('renders each FAQ as a native, closed details/summary element', () => {
    render(<FaqSection />);

    const groups = screen.getAllByRole('group'); // <details> exposes the "group" role
    expect(groups.length).toBeGreaterThan(0);
    for (const details of groups) {
      expect(details.tagName).toBe('DETAILS');
      expect(details).not.toHaveAttribute('open');
    }
  });

  it('toggles a question open on click, revealing its answer', async () => {
    const user = userEvent.setup();
    render(<FaqSection />);

    const question = screen.getByText('Is the hash chain the same as a blockchain?');
    const details = question.closest('details');
    expect(details).not.toHaveAttribute('open');

    await user.click(question);

    expect(details).toHaveAttribute('open');
  });
});
