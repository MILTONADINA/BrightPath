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

const reads = vi.hoisted(() => ({ periodsError: null as Error | null, venuesError: null as Error | null }));
vi.mock('@/hooks/useTertiaryExams', () => ({
  useExamPeriods: () => ({ data: [], isLoading: false, error: reads.periodsError, refetch: vi.fn() }),
  useExamVenues: () => ({ data: [], isLoading: false, error: reads.venuesError, refetch: vi.fn() })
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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import TertiaryExamsDashboard from '@/pages/exams/TertiaryExamsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  reads.periodsError = null;
  reads.venuesError = null;
});

describe('TertiaryExamsDashboard', () => {
  it('shows zero KPI tiles and the No exam periods / No venues empty states when both reads are empty', () => {
    const { getByText, getAllByText, queryByTestId } = wrap(<TertiaryExamsDashboard />);
    expect(getByText('Total Capacity').closest('[data-testid="card"]')).toHaveTextContent(/^Total Capacity0$/);
    expect(getByText('Active').closest('[data-testid="card"]')).toHaveTextContent(/^Active0$/);
    expect(getByText('0 periods')).toBeInTheDocument();
    expect(getByText('0 venues')).toBeInTheDocument();
    expect(getByText('No exam periods')).toBeInTheDocument();
    expect(getByText('No venues')).toBeInTheDocument();
    expect(getAllByText('Exam Periods').length).toBeGreaterThan(0);
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it.each(['periodsError', 'venuesError'] as const)('renders an error instead of zero exam KPIs when %s is set', (read) => {
    reads[read] = new Error('offline');
    const { getByTestId, queryByText } = wrap(<TertiaryExamsDashboard />);
    expect(getByTestId('errorstate')).toHaveTextContent('Failed to load');
    expect(queryByText('No exam periods')).toBeNull();
    expect(queryByText('Total Capacity')).toBeNull();
  });
});
