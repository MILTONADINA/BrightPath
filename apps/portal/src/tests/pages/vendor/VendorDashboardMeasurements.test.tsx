/**
 * VendorDashboard renders MEASUREMENTS, not decoration.
 *
 * INV-MONEY-001 — the tiles are fed by `plan_catalog.monthly_price_cents`, the
 * platform's USD price book, so they must be formatted with
 * PLAN_CATALOG_CURRENCY. `formatCurrency`'s `currency = "KES"` default stamped
 * "KSh" on USD figures.
 *
 * INV-TRUTH-002 — the "+" and the upward arrow asserted a positive growth rate
 * regardless of sign, and `?? 0` rendered an absent measurement as "+0%".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockVendorQuery: { current: unknown } = { current: null };

vi.mock('@/hooks/useVendor', () => ({
  useVendorMetrics: () => mockVendorQuery.current,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: () => <div data-testid="page-header" />,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="spinner" />,
}));

import VendorDashboard from '@/pages/vendor/VendorDashboard';

const baseMetrics = {
  totalTenants: 12,
  activeTenants: 10,
  totalRevenue: '0.00',
  monthlyRecurringRevenue: '500.00',
  churnRate: 0,
  growthRate: 0,
};

function renderWith(data: unknown) {
  mockVendorQuery.current = { data, isLoading: false, error: null };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <VendorDashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('VendorDashboard measurements', () => {
  beforeEach(() => {
    mockVendorQuery.current = null;
  });

  it('labels the platform price book in its own currency, not the KES default', () => {
    const { container } = renderWith({ ...baseMetrics, monthlyRecurringRevenue: '500.00' });
    // plan_catalog is USD: 500 must read as $ 500, never KSh 500.
    expect(container.textContent).toContain('$ 500');
    expect(container.textContent).not.toContain('KSh');
    // Avg revenue/tenant is the same denomination: 500 / 10 = $ 50.
    expect(container.textContent).toContain('$ 50');
  });

  it('renders MRR beyond the IEEE safe range without rounding it', () => {
    const { container } = renderWith({
      ...baseMetrics,
      activeTenants: 1,
      monthlyRecurringRevenue: '90071992547409.91',
    });
    expect(container.textContent).toContain('$ 90,071,992,547,409.91');
    expect(container.textContent).not.toContain('Amount unavailable');
  });

  it('renders a FALLING growth rate with its own sign and a downward arrow', () => {
    const { container } = renderWith({ ...baseMetrics, growthRate: -12.5 });
    expect(container.textContent).toContain('-12.5% from last month');
    expect(container.textContent).not.toContain('+-12.5%');
    expect(screen.queryAllByTestId('TrendingUpIcon')).toHaveLength(0);
  });

  it('renders a RISING growth rate with a plus and an upward arrow', () => {
    const { container } = renderWith({ ...baseMetrics, growthRate: 8.25 });
    expect(container.textContent).toContain('+8.25% from last month');
    expect(screen.getAllByTestId('TrendingUpIcon').length).toBeGreaterThan(0);
  });

  it('renders a FLAT growth rate without claiming a direction', () => {
    const { container } = renderWith({ ...baseMetrics, growthRate: 0 });
    expect(container.textContent).toContain('0% from last month');
    expect(container.textContent).not.toContain('+0%');
    expect(screen.queryAllByTestId('TrendingUpIcon')).toHaveLength(0);
  });

  it('shows a placeholder — never a plausible zero — when no metrics were returned', () => {
    const { container } = renderWith(undefined);
    expect(container.textContent).toContain('— from last month');
    expect(container.textContent).not.toContain('+0%');
    expect(container.textContent).not.toContain('$ 0');
    expect(container.textContent).not.toContain('0.0%');
    expect(container.textContent).not.toContain('Needs attention');
  });

  it('calls a measured 0% churn healthy retention', () => {
    const { container } = renderWith({ ...baseMetrics, churnRate: 0 });
    expect(container.textContent).toContain('0.0%');
    expect(container.textContent).toContain('Healthy retention');
  });
});
