import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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

const { useLibraryBooksMock, useLibraryTransactionsMock } = vi.hoisted(() => ({
  useLibraryBooksMock: vi.fn(),
  useLibraryTransactionsMock: vi.fn(),
}));

vi.mock('@/hooks/useLibrary', () => ({
  useLibraryBooks: (filters?: unknown) => useLibraryBooksMock(filters),
  useLibraryTransactions: () => useLibraryTransactionsMock(),
  useReturnBook: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/library/BookDialog', () => ({
  AddBookDialog: (props: any) => <div data-testid="AddBookDialog">{props.children || 'AddBookDialog'}</div>
}));

vi.mock('@/components/library/IssueBookDialog', () => ({
  IssueBookDialog: (props: any) => <div data-testid="IssueBookDialog">{props.children || 'IssueBookDialog'}</div>
}));

vi.mock('@/components/library/RecentBookIssuesTable', () => ({
  RecentBookIssuesTable: (props: any) => <div data-testid="RecentBookIssuesTable">{props.children || 'RecentBookIssuesTable'}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div>{title}<button onClick={retry}>Retry</button></div>,
}));

import { LibraryManagementTab } from '@/components/library/LibraryManagementTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LibraryManagementTab', () => {
  beforeEach(() => {
    useLibraryBooksMock.mockReset().mockReturnValue({
      data: [{
        id: 'book-1',
        title: 'Things Fall Apart',
        author: 'Chinua Achebe',
        isbn: '9780385474542',
        category: 'fiction',
        total_copies: 2,
        available_copies: 1,
      }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    useLibraryTransactionsMock.mockReset().mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('renders book-read failure before any zero inventory', () => {
    useLibraryBooksMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('books unavailable'),
      refetch: vi.fn(),
    });
    wrap(<LibraryManagementTab />);
    expect(screen.getByText('Library data unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No books in library yet')).toBeNull();
  });

  it('renders circulation-read failure before any zero inventory', () => {
    useLibraryTransactionsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('loans unavailable'),
      refetch: vi.fn(),
    });
    wrap(<LibraryManagementTab />);
    expect(screen.getByText('Library data unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No books in library yet')).toBeNull();
  });

  afterEach(() => vi.useRealTimers());

  it('renders LibraryManagementTab without crashing', () => {
    const { container } = wrap(<LibraryManagementTab />);
    expect(container).toBeTruthy();
  });

  it('queries the server when inventory search changes', () => {
    wrap(<LibraryManagementTab />);

    fireEvent.change(screen.getByPlaceholderText('Search books...'), {
      target: { value: '978-1-later-title' },
    });

    expect(useLibraryBooksMock).toHaveBeenLastCalledWith({
      search: '978-1-later-title',
    });
  });

  it('does not count a loan due on the tenant day as overdue', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T06:00:00.000Z'));
    useLibraryTransactionsMock.mockReturnValue({
      data: [{
        id: 'loan-due-today',
        due_date: '2026-08-21T00:00:00.000Z',
        returned_date: null,
      }],
      isLoading: false,
    });

    wrap(<LibraryManagementTab />);

    // R121-15/R121-37 — INV-TIME-001: UTC midnight is not "past" at 09:00 EAT.
    expect(screen.getByText('Overdue').parentElement).toHaveTextContent('Overdue0');
  });
});
