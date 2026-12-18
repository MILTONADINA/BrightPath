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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
}));

import { CustomPlanPriceSummary } from '@/components/onboarding/CustomPlanPriceSummary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const featurePricing = {
  sms_comms: { name: 'SMS Communications', price: 1000, included: false },
  fees_billing: { name: 'Fees & Billing', price: 2000, included: false },
  core_sis: { name: 'Student Information System', price: 0, included: true },
};

const parameterPricing = {
  max_seats: { name: 'Student Seats', basePrice: 3000, pricePerUnit: 10 },
  storage_gb: { name: 'Storage (GB)', basePrice: 500, pricePerUnit: 50 },
};

describe('CustomPlanPriceSummary', () => {
  it('omits Selected Features when only included features are on and itemises capacity charges', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{ sms_comms: false, fees_billing: false, core_sis: true }}
        parameters={{ max_seats: 200, storage_gb: 10 }}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={6500}
        currency="KES"
      />
    );
    expect(screen.queryByText('Selected Features')).toBeNull();
    expect(screen.queryByText('SMS Communications')).toBeNull();
    expect(screen.getByText('Student Seats (200 units)')).toBeInTheDocument();
    expect(screen.getByText('+5,000 KES')).toBeInTheDocument();
    expect(screen.getByText('Storage (GB) (10 units)')).toBeInTheDocument();
    expect(screen.getByText('+1,000 KES')).toBeInTheDocument();
    expect(screen.getByText('6,500 KES')).toBeInTheDocument();
  });

  it('renders Total Monthly Cost heading', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={2000}
        currency="KES"
      />
    );
    expect(screen.getByText('Total Monthly Cost')).toBeTruthy();
  });

  it('renders estimated price', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={5000}
        currency="KES"
      />
    );
    expect(screen.getByText(/5,000 KES/)).toBeTruthy();
  });

  it('renders base platform fee', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={2000}
        currency="KES"
      />
    );
    expect(screen.getByText('Base Platform Fee')).toBeTruthy();
    // "2,000 KES" appears in both the base fee line and total — use getAllByText
    expect(screen.getAllByText('2,000 KES').length).toBeGreaterThanOrEqual(1);
  });

  it('renders "per month" label', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={2000}
        currency="KES"
      />
    );
    expect(screen.getByText('per month')).toBeTruthy();
  });

  it('shows selected features section when features enabled', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{ sms_comms: true, fees_billing: false, core_sis: true }}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={3000}
        currency="KES"
      />
    );
    expect(screen.getByText('Selected Features')).toBeTruthy();
    expect(screen.getByText('SMS Communications')).toBeTruthy();
  });

  it('does not show Selected Features section when no extras enabled', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{ core_sis: true }}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={2000}
        currency="KES"
      />
    );
    expect(screen.queryByText('Selected Features')).toBeNull();
  });

  it('shows capacity charges when parameters > 0', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{ max_seats: 100, storage_gb: 5 }}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={8500}
        currency="KES"
      />
    );
    expect(screen.getByText('Capacity Charges')).toBeTruthy();
    expect(screen.getByText(/Student Seats/)).toBeTruthy();
  });

  it('renders subject to approval note', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={2000}
        currency="KES"
      />
    );
    expect(screen.getByText(/Subject to approval/)).toBeTruthy();
  });

  it('shows feature price with + prefix', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{ sms_comms: true, core_sis: true }}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={3000}
        currency="KES"
      />
    );
    expect(screen.getByText('+1,000 KES')).toBeTruthy();
  });

  it('renders card container', () => {
    wrap(
      <CustomPlanPriceSummary
        features={{}}
        parameters={{}}
        featurePricing={featurePricing}
        parameterPricing={parameterPricing}
        estimatedPrice={2000}
        currency="KES"
      />
    );
    expect(screen.getByTestId('card')).toBeTruthy();
  });
});
