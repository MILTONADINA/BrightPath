import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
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

const library = vi.hoisted(() => ({ books: null as any, borrowings: null as any, isLoading: true }));
vi.mock('@/hooks/useLibrary', () => ({
  useLibraryBooks: () => ({ data: library.books, isLoading: library.isLoading, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useLibraryBorrowings: () => ({ data: library.borrowings, isLoading: library.isLoading, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Africa/Nairobi' },
    formatCurrency: (amount: number) => `ETB ${amount}`,
  }),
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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import LibraryManagementPage from '@/pages/library/LibraryManagementPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LibraryManagementPage', () => {
  beforeEach(() => {
    library.books = null;
    library.borrowings = null;
    library.isLoading = true;
  });
  afterEach(() => vi.useRealTimers());

  it('shows only a progress indicator while books and borrowings are loading', () => {
    const { getByRole, queryByTestId } = wrap(<LibraryManagementPage />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
  });

  it('shows the Library header with the no-books and no-transactions empty states once both reads return nothing', () => {
    library.books = [];
    library.borrowings = [];
    library.isLoading = false;
    const { getByTestId, getByText } = wrap(<LibraryManagementPage />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Library');
    expect(getByText('No books')).toBeInTheDocument();
    expect(getByText('No transactions')).toBeInTheDocument();
  });

  it('R121-35 / INV-TIME-001: does not count a borrowing due on the tenant day as overdue', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T00:30:00.000Z'));
    library.books = [];
    library.borrowings = [{
      id: 'br-today', book_id: 'bk1', borrowed_date: '2026-08-01',
      due_date: '2026-08-21T00:00:00.000Z', returned_date: null,
    }];
    library.isLoading = false;

    const { getByText } = wrap(<LibraryManagementPage />);
    const card = getByText('Overdue').closest('[data-testid="card"]');
    expect(card?.querySelector('[data-testid="cardcontent"]')?.textContent?.trim()).toBe('0');
  });
});
