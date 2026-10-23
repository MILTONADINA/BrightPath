import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ImportHistoryRow } from '@/lib/api/import-history';
import type { HealthCheck } from '@/lib/data-health';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

interface ImportQueryState {
  data: ImportHistoryRow[] | undefined;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
  hasMore: boolean;
  loadMore: () => void;
  isFetchingNextPage: boolean;
}
interface HealthQueryState { data: HealthCheck[]; isLoading: boolean; error: Error | null; refetch: () => void }

const emptyImports = (): ImportQueryState => ({
  data: [], isLoading: false, error: null, refetch: () => undefined, hasMore: false,
  loadMore: () => undefined, isFetchingNextPage: false,
});
const emptyHealth = (): HealthQueryState => ({ data: [], isLoading: false, error: null, refetch: () => undefined });

const importQuery = vi.hoisted(() => ({
  current: { data: [], isLoading: false, error: null, refetch: () => undefined, hasMore: false, loadMore: () => undefined, isFetchingNextPage: false } as ImportQueryState,
}));
const healthQuery = vi.hoisted(() => ({
  current: { data: [], isLoading: false, error: null, refetch: () => undefined } as HealthQueryState,
}));

vi.mock('@/hooks/useDataTools', () => ({
  useImportHistory: () => importQuery.current,
  useDataHealthChecks: () => healthQuery.current,
  useStaffImport: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentsImport: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => <div data-testid="imports-error">{title}{retry && <button onClick={retry}>Retry</button>}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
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

vi.mock('@/components/admin/ImportDetailsDialog', () => ({
  ImportDetailsDialog: ({ children, ...props }: any) => <div data-testid="importdetailsdialog" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/DataToolsTemplates', () => ({
  CsvTemplatesCard: (props: any) => <div data-testid="CsvTemplatesCard">{props.children || 'CsvTemplatesCard'}</div>,
  BulkImportCard: (props: any) => <div data-testid="BulkImportCard">{props.children || 'BulkImportCard'}</div>
}));

vi.mock('@/pages/admin/DataToolsImportDialogs', () => ({
  StaffImportDialog: (props: any) => <div data-testid="StaffImportDialog">{props.children || 'StaffImportDialog'}</div>,
  StudentsImportDialog: (props: any) => <div data-testid="StudentsImportDialog">{props.children || 'StudentsImportDialog'}</div>,
  PlaceholderImportDialog: (props: any) => <div data-testid="PlaceholderImportDialog">{props.children || 'PlaceholderImportDialog'}</div>
}));

import DataTools from '@/pages/admin/DataTools';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DataTools', () => {
  beforeEach(() => {
    importQuery.current = emptyImports();
    healthQuery.current = emptyHealth();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<DataTools />);
    expect(container).toBeTruthy();
  });

  // INV-TRUTH-001: the rejection branch must precede the genuine empty state.
  it('renders an import-history error instead of saying no imports ran', () => {
    importQuery.current = { ...emptyImports(), data: undefined, error: new Error('outage') };
    wrap(<DataTools />);
    expect(screen.getByTestId('imports-error')).toHaveTextContent('Failed to load import history');
    expect(screen.queryByText(/No imports yet/)).toBeNull();
  });

  it('renders a mapped import row (counts and a valid date) and says older imports exist when hasMore', () => {
    const loadMore = vi.fn();
    importQuery.current = {
      ...emptyImports(),
      loadMore,
      data: [{
        id: 'audit-1', job_id: 'job-1', file_name: 'term1.csv', import_type: 'students',
        records_total: 10, records_success: 8, records_failed: 2, status: 'completed',
        started_at: '2026-10-19T10:00:00.000Z',
      }],
      hasMore: true,
    };
    wrap(<DataTools />);
    expect(screen.getByText('term1.csv')).toBeInTheDocument();
    expect(screen.getByText(/8\/10/)).toBeInTheDocument();
    expect(screen.getByText('(2 failed)')).toBeInTheDocument();
    expect(screen.queryByText('Invalid Date')).toBeNull();
    expect(screen.getByText(/Showing the 1 most recent imports; older imports exist\./)).toBeInTheDocument();
    // Older imports must be reachable: the control asks the hook for the next keyset page.
    fireEvent.click(screen.getByText('Load older imports'));
    expect(loadMore).toHaveBeenCalledTimes(1);
  });

  const importRow = (overrides: Partial<ImportHistoryRow>): ImportHistoryRow => ({
    id: 'audit-1', job_id: 'job-1', file_name: 'term1.csv', import_type: 'students',
    records_total: 10, records_success: 8, records_failed: 2, status: 'completed',
    started_at: '2026-10-19T10:00:00.000Z', ...overrides,
  });

  // The details endpoint is keyed by the server job id, not the audit row id.
  it('opens details with the job id (never the audit row id) and disables the button without one', () => {
    importQuery.current = {
      ...emptyImports(),
      data: [importRow({ id: 'audit-1', job_id: 'job-1' }), importRow({ id: 'audit-2', job_id: null })],
    };
    wrap(<DataTools />);
    expect(screen.queryByTestId('importdetailsdialog')).toBeNull();
    const [withJob, withoutJob] = screen.getAllByText('View Details').map((el) => el.closest('[data-testid="button"]') as HTMLElement);
    expect(withJob).not.toHaveAttribute('disabled');
    expect(withoutJob).toHaveAttribute('disabled');
    fireEvent.click(withJob);
    expect(screen.getByTestId('importdetailsdialog')).toHaveAttribute('importid', 'job-1');
  });

  // INV-CONTRACT-035: imports run from this page leave no import-history row.
  it('tells the admin that imports run from this page are not listed in the history', () => {
    wrap(<DataTools />);
    expect(screen.getByText(/Imports run directly from this page are not recorded here/)).toBeInTheDocument();
  });

  it('renders and retries a health-check rejection instead of a blank report', () => {
    const refetch = vi.fn();
    healthQuery.current = { ...emptyHealth(), error: new Error('health outage'), refetch };
    wrap(<DataTools />);
    expect(screen.getByTestId('imports-error')).toHaveTextContent('Failed to load data health');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
