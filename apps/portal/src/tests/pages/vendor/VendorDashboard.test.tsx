import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

interface Metrics {
  monthlyRecurringRevenue?: string | null;
  growthRate?: number | null;
  activeTenants?: number | null;
  totalTenants?: number | null;
  churnRate?: number | null;
}

const state = vi.hoisted(() => ({
  query: { data: undefined as Metrics | undefined, isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useVendor', () => ({ useVendorMetrics: () => state.query }));

import VendorDashboard from '@/pages/vendor/VendorDashboard';

const valueUnder = (title: string) =>
  screen.getByText(title).parentElement?.nextElementSibling?.textContent;

describe('VendorDashboard', () => {
  beforeEach(() => {
    state.query = { data: undefined, isLoading: false, error: null };
  });

  it('shows the loading status while metrics load', () => {
    state.query = { data: undefined, isLoading: true, error: null };
    render(<VendorDashboard />);
    expect(screen.getByRole('status', { name: 'Loading...' })).toBeInTheDocument();
    expect(screen.queryByText('Monthly Revenue')).toBeNull();
  });

  it('shows the failure message and no metric cards when metrics fail', () => {
    state.query = { data: undefined, isLoading: false, error: new Error('down') };
    render(<VendorDashboard />);
    expect(screen.getByText('Failed to load metrics. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText('Monthly Revenue')).toBeNull();
  });

  it('renders measured revenue, growth, tenants, churn and revenue per tenant', () => {
    state.query = {
      data: { monthlyRecurringRevenue: '1000.00', growthRate: 12.5, activeTenants: 4, totalTenants: 5, churnRate: 0 },
      isLoading: false,
      error: null,
    };
    render(<VendorDashboard />);
    expect(valueUnder('Monthly Revenue')).toBe('$ 1,000+12.5% from last month');
    expect(valueUnder('Active Tenants')).toBe('4of 5 total tenants');
    expect(valueUnder('Churn Rate')).toBe('0.0%Healthy retention');
    expect(valueUnder('Avg Revenue/Tenant')).toBe('$ 250per month');
  });

  it('shows placeholders, never zeros, when the API returns no measurements', () => {
    state.query = { data: {}, isLoading: false, error: null };
    render(<VendorDashboard />);
    expect(valueUnder('Monthly Revenue')).toBe('—— from last month');
    expect(valueUnder('Active Tenants')).toBe('—of — total tenants');
    expect(valueUnder('Churn Rate')).toBe('——');
    expect(valueUnder('Avg Revenue/Tenant')).toBe('—per month');
  });
});
