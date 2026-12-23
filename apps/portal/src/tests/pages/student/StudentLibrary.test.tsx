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

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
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

vi.mock('@/pages/student/hooks/useStudentLibrary', () => ({
  useStudentLibrary: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/pages/student/hooks/useStudentLibrary', () => ({
  useStudentLibrary: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/pages/student/StudentLibrarySearch', () => ({
  PhysicalBooksSearch: (props: any) => <div data-testid="PhysicalBooksSearch">{props.children || 'PhysicalBooksSearch'}</div>,
  DigitalResourcesSearch: (props: any) => <div data-testid="DigitalResourcesSearch">{props.children || 'DigitalResourcesSearch'}</div>
}));

vi.mock('@/pages/student/StudentLibraryGrid', () => ({
  PhysicalBookGrid: (props: any) => <div data-testid="PhysicalBookGrid">{props.children || 'PhysicalBookGrid'}</div>,
  DigitalResourceGrid: (props: any) => <div data-testid="DigitalResourceGrid">{props.children || 'DigitalResourceGrid'}</div>
}));

vi.mock('@/pages/student/StudentLibraryBorrowed', () => ({
  BorrowedBooksList: (props: any) => <div data-testid="BorrowedBooksList">{props.children || 'BorrowedBooksList'}</div>
}));

vi.mock('@/pages/student/StudentLibraryDetail', () => ({
  BookDetailDialog: (props: any) => <div data-testid="BookDetailDialog">{props.children || 'BookDetailDialog'}</div>,
  ResourceViewerDialog: (props: any) => <div data-testid="ResourceViewerDialog">{props.children || 'ResourceViewerDialog'}</div>
}));

import StudentLibrary from '@/pages/student/StudentLibrary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentLibrary', () => {
  it('shows only the loading spinner, with no library header, search or grids, while loading', () => {
    const { getByTestId, queryByTestId, queryByText } = wrap(<StudentLibrary />);
    expect(getByTestId('loadingspinner')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
    expect(queryByText('Physical Books')).toBeNull();
    expect(queryByTestId('PhysicalBooksSearch')).toBeNull();
    expect(queryByTestId('PhysicalBookGrid')).toBeNull();
    expect(queryByTestId('BorrowedBooksList')).toBeNull();
  });
});
