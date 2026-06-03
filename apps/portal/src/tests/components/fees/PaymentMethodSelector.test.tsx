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

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    payment: {
      mpesa: { enabled: true },
      stripe: { enabled: false },
      card: { enabled: false },
      airtelMoney: { enabled: true },
      bankTransfer: { enabled: true, manualVerification: false },
      mtnMobileMoney: { enabled: true },
    },
  }),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
  Typography: ({ children }: any) => <p>{children}</p>,
}));

import { PaymentMethodSelector } from '@/components/fees/PaymentMethodSelector';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('PaymentMethodSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(
      <PaymentMethodSelector value="cash" onValueChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows the default label "Payment Method"', () => {
    wrap(<PaymentMethodSelector value="cash" onValueChange={vi.fn()} />);
    expect(screen.getByText(/Payment Method/)).toBeInTheDocument();
  });

  it('shows a custom label when provided', () => {
    wrap(<PaymentMethodSelector value="cash" onValueChange={vi.fn()} label="Select Method" />);
    expect(screen.getByText(/Select Method/)).toBeInTheDocument();
  });

  it('renders a select element', () => {
    wrap(<PaymentMethodSelector value="mpesa" onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeInTheDocument();
  });

  it('shows M-Pesa option when enabled', () => {
    wrap(<PaymentMethodSelector value="" onValueChange={vi.fn()} />);
    expect(screen.getByText('M-Pesa')).toBeInTheDocument();
  });

  it('shows Airtel Money option', () => {
    wrap(<PaymentMethodSelector value="" onValueChange={vi.fn()} />);
    expect(screen.getByText('Airtel Money')).toBeInTheDocument();
  });

  it('shows Cash option when includeManualMethods=true', () => {
    wrap(<PaymentMethodSelector value="" onValueChange={vi.fn()} includeManualMethods={true} />);
    expect(screen.getByText('Cash')).toBeInTheDocument();
  });

  it('does not show Cash when includeManualMethods=false', () => {
    wrap(<PaymentMethodSelector value="" onValueChange={vi.fn()} includeManualMethods={false} />);
    expect(screen.queryByText('Cash')).not.toBeInTheDocument();
  });

  it('shows MTN Mobile Money option', () => {
    wrap(<PaymentMethodSelector value="" onValueChange={vi.fn()} />);
    expect(screen.getByText('MTN Mobile Money')).toBeInTheDocument();
  });

  it('shows Bank Transfer option when enabled', () => {
    wrap(<PaymentMethodSelector value="" onValueChange={vi.fn()} />);
    expect(screen.getByText('Bank Transfer')).toBeInTheDocument();
  });

  it('renders with no payment methods when all disabled', () => {
    const { container } = wrap(
      <PaymentMethodSelector
        value=""
        onValueChange={vi.fn()}
        includeManualMethods={false}
        tenantSettings={{ mpesaEnabled: false, stripeEnabled: false, airtelEnabled: false, mtnEnabled: false }}
      />
    );
    expect(container).toBeTruthy();
  });
});
