import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const reads = vi.hoisted(() => ({ structuresError: null as Error | null, statsError: null as Error | null }));
vi.mock('@/hooks/queries/useFinancial', () => ({
  useFeeStructures: () => ({ data: [], isLoading: false, error: reads.structuresError, refetch: vi.fn() }),
  useFeeStats: () => ({ data: { currency: 'KES', totalInvoiced: 0, totalCollected: 0, totalOutstanding: 0, collectionRate: 0, invoiceCount: 0, paidInvoices: 0, overdueInvoices: 0 }, isLoading: false, error: reads.statsError, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="errorstate">{title}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import FeeStructuresPage from '@/pages/finance/FeeStructuresPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  reads.structuresError = null;
  reads.statsError = null;
});

describe('FeeStructuresPage', () => {
  it('with a successful empty read shows the four stat tiles, "0 structures" and the empty message', () => {
    const { getByText, queryByTestId } = wrap(<FeeStructuresPage />);
    for (const label of ['Total Invoiced', 'Collected', 'Outstanding', 'Collection Rate']) {
      expect(getByText(label)).toBeTruthy();
    }
    expect(getByText('0 structures')).toBeTruthy();
    expect(getByText('No fee structures')).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it.each(['structuresError', 'statsError'] as const)('renders an error instead of fee zeroes when %s is set', (read) => {
    reads[read] = new Error('offline');
    const { getByTestId, queryByText } = wrap(<FeeStructuresPage />);
    expect(getByTestId('errorstate')).toHaveTextContent('Failed to load');
    expect(queryByText('Total Invoiced')).toBeNull();
    expect(queryByText('No fee structures')).toBeNull();
  });
});
