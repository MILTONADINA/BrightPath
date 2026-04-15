import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Mock Stripe hooks
vi.mock('@stripe/react-stripe-js', () => ({
  PaymentElement: () => <div data-testid="payment-element" />,
  useStripe: vi.fn(() => null),
  useElements: vi.fn(() => null),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => (
    <div data-testid="alert" data-variant={variant} {...props}>{children}</div>
  ),
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { StripeCardForm } from '@/components/payments/StripeCardForm';
import { useStripe, useElements } from '@stripe/react-stripe-js';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  amount: 5000,
  onSuccess: vi.fn(),
  onError: vi.fn(),
};

describe('StripeCardForm', () => {
  it('renders the form', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByTestId('payment-element')).toBeTruthy();
  });

  it('shows the pay button with correct amount', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText('Pay 5,000 KES')).toBeTruthy();
  });

  it('shows amount to pay label', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText('Amount to pay:')).toBeTruthy();
  });

  it('shows amount value in summary box', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText('5,000 KES')).toBeTruthy();
  });

  it('shows security notice', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText(/secured by Stripe/)).toBeTruthy();
  });

  it('disables submit button when stripe is null', () => {
    vi.mocked(useStripe).mockReturnValue(null);
    wrap(<StripeCardForm {...defaultProps} />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('renders submit button as enabled when stripe and elements are set', () => {
    const mockStripe = { confirmPayment: vi.fn() } as any;
    const mockElements = {} as any;
    vi.mocked(useStripe).mockReturnValue(mockStripe);
    vi.mocked(useElements).mockReturnValue(mockElements);
    wrap(<StripeCardForm {...defaultProps} />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('does not show error alert initially', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.queryByText(/Payment failed/)).toBeNull();
  });

  it('renders different amounts correctly', () => {
    wrap(<StripeCardForm {...defaultProps} amount={10000} />);
    expect(screen.getByText('Pay 10,000 KES')).toBeTruthy();
  });

  it('renders payment element placeholder', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByTestId('payment-element')).toBeTruthy();
  });
});
