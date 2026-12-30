import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const batch = vi.hoisted(() => ({
  state: { operations: [] as unknown[], isLoading: false, error: null as Error | null, cancelBatchOperation: vi.fn(), refetch: vi.fn() },
}));
vi.mock('@/hooks/useBatchOperations', () => ({
  useBatchOperations: () => batch.state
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import BatchOperationsDashboard from '@/pages/admin/BatchOperationsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BatchOperationsDashboard', () => {
  beforeEach(() => {
    Object.assign(batch.state, { operations: [], isLoading: false, error: null });
    batch.state.cancelBatchOperation.mockClear();
  });

  const op = (id: string, status: string) => ({
    id, operation_type: `import-${id}`, entity_type: 'students', status, total_records: 10, processed_records: 4,
    failed_records: 0, created_at: null, started_at: null, completed_at: null,
  });

  it('shows the Batch Operations header and the empty state when there are no operations', () => {
    wrap(<BatchOperationsDashboard />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Batch Operations');
    expect(screen.getByText('No batch operations')).toBeInTheDocument();
  });

  it('renders operation rows and cancels only a pending/processing operation by its id', () => {
    batch.state.operations = [op('op1', 'processing'), op('op2', 'completed')];
    wrap(<BatchOperationsDashboard />);
    expect(screen.getByText('import-op1')).toBeInTheDocument();
    expect(screen.getByText('import-op2')).toBeInTheDocument();
    expect(screen.getAllByText('4/10')).toHaveLength(2);
    const cancels = screen.getAllByText('Cancel');
    expect(cancels).toHaveLength(1);
    fireEvent.click(cancels[0]);
    expect(batch.state.cancelBatchOperation).toHaveBeenCalledWith('op1');
  });

  it('shows the load-failure state when the operations read fails', () => {
    batch.state.error = new Error('offline');
    wrap(<BatchOperationsDashboard />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(screen.queryByText('No batch operations')).toBeNull();
  });
});
