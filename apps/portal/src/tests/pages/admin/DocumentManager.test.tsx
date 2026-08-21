import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useDocuments: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDocumentFolders: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteDocument: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  // Upload is now wired to a real mutation hook; the page reads mutate/isPending.
  useUploadDocument: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, error: null })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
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

import DocumentManager from '@/pages/admin/DocumentManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DocumentManager', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DocumentManager />);
    expect(container).toBeTruthy();
  });

  // ---- Graceful degradation (R22-03) ----
  // The Document-Manager backend CRUD is unbuilt, so the reads 404 and degrade
  // to [] (error stays null). The page MUST then render its honest empty state,
  // NOT the hard "Failed to load" error screen. (useDocuments is mocked above to
  // return { data: [], error: null }, exactly the 404-degraded shape.)
  it('renders the honest empty state (not the error screen) when reads degrade to empty', () => {
    const { queryByTestId, getByText } = wrap(<DocumentManager />);
    // No "Failed to load" ErrorState screen.
    expect(queryByTestId('errorstate')).toBeNull();
    // Honest "not available yet" empty state is shown instead.
    expect(getByText('Document management is not available yet')).toBeTruthy();
  });

  it('disables the Upload control while the write backend is absent', () => {
    const { getAllByTestId } = wrap(<DocumentManager />);
    // The Upload button is the only Button rendered with a `disabled` prop set.
    const disabledButtons = getAllByTestId('button').filter(
      (el) => (el as HTMLElement).getAttribute('disabled') !== null,
    );
    expect(disabledButtons.length).toBeGreaterThanOrEqual(1);
  });
});
