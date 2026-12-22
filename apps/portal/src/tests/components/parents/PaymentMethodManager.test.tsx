import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

import { PaymentMethodManager } from '@/components/parents/PaymentMethodManager';

beforeEach(() => {
  toastMock.success.mockReset();
  toastMock.error.mockReset();
});

describe('PaymentMethodManager', () => {
  it('shows the title and the honest empty state instead of a fabricated payment method', () => {
    render(<PaymentMethodManager />);
    expect(screen.getByText('Payment Methods')).toBeInTheDocument();
    expect(screen.getByText('Manage how you pay for your subscription')).toBeInTheDocument();
    expect(screen.getByText('No payment methods added yet')).toBeInTheDocument();
    expect(screen.queryByText('Default')).toBeNull();
    expect(screen.queryByText(/M-Pesa/)).toBeNull();
  });

  it('offers no per-method actions and keeps Add Method disabled with an explanation', () => {
    render(<PaymentMethodManager />);
    const add = screen.getByRole('button', { name: /Add Method/ });
    expect(add).toBeDisabled();
    expect(add).toHaveAttribute('title', 'Adding payment methods is coming soon');
    expect(screen.queryByRole('button', { name: 'Set Default' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('emits no success or error toast on mount', () => {
    render(<PaymentMethodManager />);
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});
