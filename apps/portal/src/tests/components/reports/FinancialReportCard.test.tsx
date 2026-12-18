import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const financialApi = vi.hoisted(() => ({
  fetchFinancialReportTerms: vi.fn(),
  fetchFinancialReportByTerm: vi.fn(),
}));
vi.mock('@/lib/api/financial', () => financialApi);

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

vi.mock('@/lib/excel-utils', () => ({
  exportToExcel: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { FinancialReportCard } from '@/components/reports/FinancialReportCard';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinancialReportCard', () => {
  beforeEach(() => {
    financialApi.fetchFinancialReportTerms.mockReset();
    financialApi.fetchFinancialReportByTerm.mockReset();
  });

  it('reads academic terms and states a verified-empty term list without requesting a report', async () => {
    financialApi.fetchFinancialReportTerms.mockResolvedValue([]);
    wrap(<FinancialReportCard />);
    expect(screen.getByText('Financial Reports')).toBeInTheDocument();
    expect(await screen.findByText('No academic terms are available for financial reports.')).toBeInTheDocument();
    expect(financialApi.fetchFinancialReportTerms).toHaveBeenCalledTimes(1);
    expect(financialApi.fetchFinancialReportByTerm).not.toHaveBeenCalled();
    expect(screen.queryByText('Export Report')).not.toBeInTheDocument();
  });

  it('shows a retryable outage instead of an empty term list when the terms read fails', async () => {
    financialApi.fetchFinancialReportTerms.mockRejectedValueOnce(new Error('terms offline'));
    financialApi.fetchFinancialReportTerms.mockResolvedValueOnce([]);
    wrap(<FinancialReportCard />);
    expect(await screen.findByText('Academic terms unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No academic terms are available for financial reports.')).not.toBeInTheDocument();
    screen.getByRole('button', { name: 'Retry' }).click();
    expect(await screen.findByText('No academic terms are available for financial reports.')).toBeInTheDocument();
    expect(financialApi.fetchFinancialReportTerms).toHaveBeenCalledTimes(2);
  });
});
