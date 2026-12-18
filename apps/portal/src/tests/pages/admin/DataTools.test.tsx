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

const importQuery = vi.hoisted(() => ({
  current: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
const healthQuery = vi.hoisted(() => ({
  current: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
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
    importQuery.current = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    healthQuery.current = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  });

  it('shows the no-imports-yet empty state with the template and bulk import cards when history is empty', () => {
    wrap(<DataTools />);
    expect(screen.getByText(/No imports yet\. Download a template/)).toBeInTheDocument();
    expect(screen.getByTestId('CsvTemplatesCard')).toBeInTheDocument();
    expect(screen.getByTestId('BulkImportCard')).toBeInTheDocument();
    expect(screen.queryByTestId('imports-error')).toBeNull();
  });

  // INV-TRUTH-001: the rejection branch must precede the genuine empty state.
  it('renders an import-history error instead of saying no imports ran', () => {
    importQuery.current = { data: undefined as never, isLoading: false, error: new Error('outage'), refetch: vi.fn() };
    wrap(<DataTools />);
    expect(screen.getByTestId('imports-error')).toHaveTextContent('Failed to load import history');
    expect(screen.queryByText(/No imports yet/)).toBeNull();
  });

  it('renders and retries a health-check rejection instead of a blank report', () => {
    healthQuery.current = { data: [], isLoading: false, error: new Error('health outage'), refetch: vi.fn() };
    wrap(<DataTools />);
    expect(screen.getByTestId('imports-error')).toHaveTextContent('Failed to load data health');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(healthQuery.current.refetch).toHaveBeenCalledTimes(1);
  });
});
