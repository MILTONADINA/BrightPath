import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const rub = vi.hoisted(() => ({
  state: {
    data: [] as Array<{ id: string; name: string; description?: string; max_points?: number; is_template?: boolean; is_active?: boolean; created_at: string }>,
    isLoading: false,
    error: null as Error | null,
  },
}));

vi.mock('@/hooks/useRubrics', () => ({
  useRubrics: () => rub.state,
  useDeleteRubric: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import RubricsManager from '@/pages/grading/RubricsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RubricsManager', () => {
  beforeEach(() => {
    rub.state = { data: [], isLoading: false, error: null };
  });

  it('shows the empty message and zero totals when there are no rubrics', () => {
    const { getByText, getByTestId } = wrap(<RubricsManager />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Rubrics');
    expect(getByText('No rubrics')).toBeInTheDocument();
    expect(getByText('0 rubrics')).toBeInTheDocument();
  });

  it('lists each rubric and totals active, template and point counts', () => {
    rub.state.data = [
      { id: 'r1', name: 'Essay rubric', description: 'Structure and argument', max_points: 20, is_template: true, is_active: true, created_at: '2026-01-01' },
      { id: 'r2', name: 'Lab report', max_points: 15, is_template: false, is_active: false, created_at: '2026-01-02' },
    ];
    const { getByText, getAllByTestId } = wrap(<RubricsManager />);
    expect(getByText('Essay rubric')).toBeInTheDocument();
    expect(getByText('Structure and argument')).toBeInTheDocument();
    expect(getByText('Lab report')).toBeInTheDocument();
    expect(getByText('-')).toBeInTheDocument();
    expect(getByText('2 rubrics')).toBeInTheDocument();
    expect(getByText('35')).toBeInTheDocument();
    expect(getAllByTestId('tablerow')).toHaveLength(3);
  });

  it('shows the error state instead of an empty list when rubrics fail to load', () => {
    rub.state.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<RubricsManager />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('No rubrics')).toBeNull();
  });
});
