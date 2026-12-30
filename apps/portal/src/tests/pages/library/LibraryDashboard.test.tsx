import { afterAll, afterEach, beforeAll, describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mutable holder so individual tests can supply backend-shaped borrowing rows.
const libraryState: { borrowings: any[]; error: Error | null } = { borrowings: [], error: null };

vi.mock('@/hooks/useLibrary', () => ({
  useLibraryBooks: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useLibraryBorrowings: () => ({ data: libraryState.borrowings, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useLibraryStats: () => ({ data: null, isLoading: false, error: libraryState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

import LibraryDashboard from '@/pages/library/LibraryDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const originalTimezone = process.env.TZ;
beforeAll(() => { process.env.TZ = 'Atlantic/Cape_Verde'; });
afterAll(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

describe('LibraryDashboard', () => {
  it('INV-TRUTH-001: distinguishes a statistics outage from an empty library', () => { libraryState.error = new Error('offline'); const { getByTestId, queryByText } = wrap(<LibraryDashboard />); expect(getByTestId('errorstate')).toBeTruthy(); expect(queryByText('Total Books')).toBeNull(); libraryState.error = null; });
  it('shows the no-active-borrowings empty state and a zero active count when nothing is on loan', () => {
    libraryState.borrowings = [];
    const { getByText, queryByTestId } = wrap(<LibraryDashboard />);
    expect(getByText('No active borrowings')).toBeTruthy();
    expect(getByText('0 active')).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  // Regression: backend GET /library/borrowings returns borrowed_date/returned_date
  // (NOT borrowed_at/returned_at). Reading the wrong field made new Date(undefined)
  // an Invalid Date and date-fns format() threw, crashing the Borrowings tab.
  it('renders the borrowed_date column without crashing on a real backend row', () => {
    libraryState.borrowings = [
      { id: 'b1', borrowed_date: '2026-01-05', due_date: '2026-01-19', returned_date: null, library_books: { title: 'Things Fall Apart' } },
    ];
    const { getByText } = wrap(<LibraryDashboard />);
    // INV-TIME-001: library_borrowings.borrowed_date is @db.Date. In UTC-1 the
    // former instant parse rendered Jan 4 and the old assertion blessed it.
    expect(getByText('Jan 5, 2026')).toBeTruthy();
    expect(getByText('Things Fall Apart')).toBeTruthy();
  });

  it('excludes returned books (returned_date set) from the active borrowings list', () => {
    libraryState.borrowings = [
      { id: 'b1', borrowed_date: '2026-01-05', due_date: '2026-01-19', returned_date: null, library_books: { title: 'Active Book' } },
      { id: 'b2', borrowed_date: '2026-01-01', due_date: '2026-01-10', returned_date: '2026-01-08', library_books: { title: 'Returned Book' } },
    ];
    const { container, queryByText } = wrap(<LibraryDashboard />);
    expect(within(container).getByText('Active Book')).toBeTruthy();
    // Returned book must not appear in the active borrowings table.
    expect(queryByText('Returned Book')).toBeNull();
    // Active count description reflects only the one un-returned borrowing.
    expect(within(container).getByText('1 active')).toBeTruthy();
  });

  /**
   * REGRESSION (R113-25): the per-row status badge kept its OWN
   * `new Date(b.due_date) < new Date()` comparison while the Overdue tile 87
   * lines above already used the tenant-calendar-day predicate. `due_date` is
   * `@db.Date` (UTC midnight), so the badge flipped to "Overdue" at 00:00 UTC —
   * 03:00 in Nairobi — and one component printed two contradictory answers
   * about the same loan for the whole of its due day. Both now read the same
   * `today`, so the tile and the badge cannot disagree.
   */
  describe("REGRESSION: badge and tile answer from one tenant-day predicate", () => {
    afterEach(() => {
      vi.useRealTimers();
      libraryState.borrowings = [];
    });

    const dueTodayRow = (due: string) => [
      { id: 'b1', borrowed_date: '2026-08-01', due_date: due, returned_date: null, library_books: { title: 'Half of a Yellow Sun' } },
    ];

    // The tenant default zone is Africa/Nairobi (UTC+3): at 00:30 UTC on the
    // 21st it is 03:30 ON the 21st there, so a loan due the 21st is current.
    const AT_0030_UTC = new Date('2026-08-21T00:30:00.000Z');

    const overdueTileValue = (container: HTMLElement) => {
      const card = Array.from(container.querySelectorAll('[data-testid="card"]')).find(
        (c) => within(c as HTMLElement).queryByText('Overdue'),
      ) as HTMLElement;
      return within(card).getByTestId('cardcontent').textContent;
    };

    it('a loan due TODAY is badged Active and counted 0, not Overdue', () => {
      vi.useFakeTimers();
      vi.setSystemTime(AT_0030_UTC);
      libraryState.borrowings = dueTodayRow('2026-08-21T00:00:00.000Z');

      const { container, getAllByTestId } = wrap(<LibraryDashboard />);

      expect(getAllByTestId('badge').map((b) => b.textContent)).toEqual(['Active']);
      expect(overdueTileValue(container)).toBe('0');
    });

    it('a loan whose due DAY has passed is still badged Overdue and counted 1', () => {
      vi.useFakeTimers();
      vi.setSystemTime(AT_0030_UTC);
      libraryState.borrowings = dueTodayRow('2026-08-20T00:00:00.000Z');

      const { container, getAllByTestId } = wrap(<LibraryDashboard />);

      expect(getAllByTestId('badge').map((b) => b.textContent)).toEqual(['Overdue']);
      expect(overdueTileValue(container)).toBe('1');
    });
  });
});
