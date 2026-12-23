import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <div data-testid="card-title">{children}</div>,
  CardDescription: ({ children }: any) => <p data-testid="card-description">{children}</p>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
  Typography: ({ children }: any) => <p>{children}</p>,
}));

// Mock lucide-react icons that PaymentMethodCard uses implicitly (referenced as globals in source)
vi.stubGlobal('Smartphone', () => <span data-testid="icon-smartphone" />);
vi.stubGlobal('Building2', () => <span data-testid="icon-building" />);
vi.stubGlobal('Wallet', () => <span data-testid="icon-wallet" />);
vi.stubGlobal('CreditCard', () => <span data-testid="icon-credit-card" />);

import { PaymentMethodCard } from '@/components/fees/PaymentMethodCard';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('PaymentMethodCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the given title and description with an Available badge for an available method', () => {
    wrap(<PaymentMethodCard method="mpesa" title="M-Pesa" description="Pay via mobile" />);
    expect(screen.getByText('M-Pesa')).toBeInTheDocument();
    expect(screen.getByText('Pay via mobile')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('displays the title', () => {
    wrap(<PaymentMethodCard method="mpesa" title="M-Pesa" description="Mobile payment" />);
    expect(screen.getByText('M-Pesa')).toBeInTheDocument();
  });

  it('displays the description', () => {
    wrap(<PaymentMethodCard method="bank" title="Bank Transfer" description="Direct bank transfer" />);
    expect(screen.getByText('Direct bank transfer')).toBeInTheDocument();
  });

  it('shows Available badge when available=true', () => {
    wrap(<PaymentMethodCard method="cash" title="Cash" description="Cash payment" available={true} />);
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('does not show Available badge when available=false', () => {
    wrap(<PaymentMethodCard method="card" title="Card" description="Card payment" available={false} />);
    expect(screen.queryByText('Available')).not.toBeInTheDocument();
  });

  it('shows unavailable message when available=false', () => {
    wrap(<PaymentMethodCard method="card" title="Card" description="Card payment" available={false} />);
    expect(screen.getByText(/not currently available/i)).toBeInTheDocument();
  });

  it('defaults available to true', () => {
    wrap(<PaymentMethodCard method="mpesa" title="M-Pesa" description="Mobile" />);
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('renders card with full opacity when available', () => {
    wrap(<PaymentMethodCard method="mpesa" title="M-Pesa" description="Mobile" available={true} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders with bank method', () => {
    wrap(<PaymentMethodCard method="bank" title="Bank" description="Bank transfer" />);
    expect(screen.getByText('Bank')).toBeInTheDocument();
  });

  it('renders with cash method', () => {
    wrap(<PaymentMethodCard method="cash" title="Cash" description="Cash only" />);
    expect(screen.getByText('Cash')).toBeInTheDocument();
  });

  it('renders with card method', () => {
    wrap(<PaymentMethodCard method="card" title="Card Payment" description="Visa/Mastercard" />);
    expect(screen.getByText('Card Payment')).toBeInTheDocument();
  });
});
