import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/analytics', () => ({
  fetchFinancialChartData: vi.fn()
}));

import FinancialChart from '@/components/analytics/FinancialChart';
import { toFinancialChartPoints } from '@/components/analytics/financial-chart-points';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinancialChart', () => {
  it('reads the chart series once and shows the empty message for a successful empty read', async () => {
    const { fetchFinancialChartData } = await import('@/lib/api/analytics');
    vi.mocked(fetchFinancialChartData).mockClear();
    vi.mocked(fetchFinancialChartData).mockResolvedValueOnce([]);
    const fresh = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText, queryByText } = render(
      <QueryClientProvider client={fresh}><MemoryRouter><FinancialChart /></MemoryRouter></QueryClientProvider>,
    );
    await waitFor(() => expect(fetchFinancialChartData).toHaveBeenCalledTimes(1));
    expect(fetchFinancialChartData).toHaveBeenCalledWith();
    expect(await findByText('No financial data available')).toBeTruthy();
    expect(queryByText('Financial data unavailable')).toBeNull();
  });

  it('shows an explicit retryable error when the read fails', async () => {
    const { fetchFinancialChartData } = await import('@/lib/api/analytics');
    vi.mocked(fetchFinancialChartData).mockRejectedValueOnce(new Error('financial read failed'));
    const { findByText, queryByText } = wrap(<FinancialChart />);
    expect(await findByText('Financial data unavailable')).toBeTruthy();
    expect(queryByText('No financial data available')).toBeNull();
  });

  it('projects exact wire money only at the final chart boundary', () => {
    expect(toFinancialChartPoints([{
      month: '2026-01',
      invoiced: '1234.56',
      collected: '1000.01',
      outstanding: '234.55',
    }])).toEqual([{
      month: '2026-01',
      chartInvoiced: 1234.56,
      chartCollected: 1000.01,
      chartOutstanding: 234.55,
    }]);
  });

  it('does not round money above the safe chart projection boundary', () => {
    expect(toFinancialChartPoints([{
      month: '2026-01',
      invoiced: '9007199254740993.01',
      collected: '9007199254740992.99',
      outstanding: '0.02',
    }])).toEqual([{
      month: '2026-01',
      chartInvoiced: null,
      chartCollected: null,
      chartOutstanding: 0.02,
    }]);
  });
});
