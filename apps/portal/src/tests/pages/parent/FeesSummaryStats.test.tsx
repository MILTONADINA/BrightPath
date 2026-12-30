import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { FeesSummaryStats } from '@/pages/parent/FeesSummaryStats';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeesSummaryStats', () => {
  it('shows a plain 0 under each card title for a parent with no invoices', () => {
    wrap(<FeesSummaryStats totalOutstanding="0.00" totalPaid="0.00" invoiceCount={0} currencyResolution={{ kind: 'empty' }} />);
    const cards = screen.getAllByTestId('card').map((c) => c.textContent);
    expect(cards).toEqual(['Total Outstanding0', 'Total Paid0', 'Total Invoices0']);
  });

  it('says Currency unavailable rather than a unit when a non-zero total has no resolved currency', () => {
    wrap(<FeesSummaryStats totalOutstanding="10.00" totalPaid="0.00" invoiceCount={1} currencyResolution={{ kind: 'unavailable' }} />);
    const cards = screen.getAllByTestId('card').map((c) => c.textContent);
    expect(cards).toEqual(['Total OutstandingCurrency unavailable', 'Total PaidCurrency unavailable', 'Total Invoices1']);
  });

  it('labels mixed-currency aggregates instead of stamping them with one unit', () => {
    wrap(<FeesSummaryStats totalOutstanding="300.00" totalPaid="150.00" invoiceCount={2} currencyResolution={{ kind: 'mixed' }} />);
    expect(screen.getAllByText('Mixed currencies')).toHaveLength(2);
  });
});
