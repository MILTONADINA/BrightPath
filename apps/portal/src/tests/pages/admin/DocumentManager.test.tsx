import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const documentReads = vi.hoisted(() => ({
  documents: {
    data: { items: [] as any[], pageInfo: { page: 1, limit: 25, total: 0, hasMore: false } },
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useDocuments: () => documentReads.documents,
  useDeleteDocument: () => ({
    data: [],
    isLoading: false,
    error: null,
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    refetch: vi.fn(),
  }),
  // Upload is now wired to a real mutation hook; the page reads mutate/isPending.
  useUploadDocument: () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    error: null,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div data-testid="errorstate">
      {title}
      <button onClick={retry}>Retry</button>
    </div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => (
    <div data-testid="pageheader" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <div data-testid="carddescription" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => (
    <div data-testid="table" {...props}>
      {children}
    </div>
  ),
  TableBody: ({ children, ...props }: any) => (
    <div data-testid="tablebody" {...props}>
      {children}
    </div>
  ),
  TableCell: ({ children, ...props }: any) => (
    <div data-testid="tablecell" {...props}>
      {children}
    </div>
  ),
  TableHead: ({ children, ...props }: any) => (
    <div data-testid="tablehead" {...props}>
      {children}
    </div>
  ),
  TableHeader: ({ children, ...props }: any) => (
    <div data-testid="tableheader" {...props}>
      {children}
    </div>
  ),
  TableRow: ({ children, ...props }: any) => (
    <div data-testid="tablerow" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

import DocumentManager from '@/pages/admin/DocumentManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('DocumentManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    documentReads.documents = {
      data: { items: [], pageInfo: { page: 1, limit: 25, total: 0, hasMore: false } },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<DocumentManager />);
    expect(container).toBeTruthy();
  });

  it('renders the honest empty state (not the error screen) for a successful empty page', () => {
    const { queryByTestId, getByText } = wrap(<DocumentManager />);
    // No "Failed to load" ErrorState screen.
    expect(queryByTestId('errorstate')).toBeNull();
    expect(getByText('No documents')).toBeTruthy();
  });

  it('enables the Upload control now that the write routes are live', () => {
    const { getByText } = wrap(<DocumentManager />);
    const uploadButton = getByText('Upload Document').closest('[data-testid="button"]');
    expect(uploadButton).not.toBeNull();
    expect(uploadButton).not.toHaveAttribute('disabled');
  });

  it('renders and retries a collection rejection before the zero KPI', () => {
    documentReads.documents.error = new Error('documents outage');
    wrap(<DocumentManager />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('Documents unavailable');
    expect(screen.queryByText('Total Documents')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(documentReads.documents.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders the server document shape and exact total', () => {
    documentReads.documents.data = {
      items: [
        {
          id: 'd1',
          title: 'Policy',
          document_type: 'administrative',
          file_size: 2048,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      pageInfo: { page: 1, limit: 25, total: 31, hasMore: true },
    };
    wrap(<DocumentManager />);
    expect(screen.getByText('Policy')).toBeTruthy();
    expect(screen.getByText('31')).toBeTruthy();
    expect(screen.getByText('1 shown of 31')).toBeTruthy();
  });
});
