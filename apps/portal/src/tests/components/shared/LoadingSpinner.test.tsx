import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

describe('LoadingSpinner', () => {
  it('exposes a polite status named "Loading..." with visually-hidden text by default', () => {
    render(<LoadingSpinner />);
    const status = screen.getByRole('status', { name: 'Loading...' });
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Loading...');
  });

  it('names the status with and shows the custom text when given', () => {
    render(<LoadingSpinner text="Fetching invoices" className="spin-root" />);
    const status = screen.getByRole('status', { name: 'Fetching invoices' });
    expect(status).toHaveClass('spin-root');
    expect(screen.getByText('Fetching invoices')).toBeVisible();
    expect(screen.queryByText('Loading...')).toBeNull();
  });
});
