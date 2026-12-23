import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// The row shows a date-only fixture (UTC midnight) in the reader's time zone.
// Pin the zone so the expected day does not depend on the machine running it.
vi.hoisted(() => { process.env.TZ = 'UTC'; });

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const useAnnouncementsMock = vi.fn((..._args: unknown[]) => ({
  announcements: [{ id: 'a1', title: 'One', message: 'x', created_at: '2026-01-01' }],
  pagination: { total: 26, page: 1, limit: 25, hasMore: true },
  isLoading: false,
  error: null,
}));

vi.mock('@/hooks/useAnnouncements', () => ({
  useAnnouncements: (...args: unknown[]) => useAnnouncementsMock(...args),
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

import AnnouncementsPage from '@/pages/communication/AnnouncementsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// The fixture's date has no time, so it reads as UTC midnight: the expected
// "Jan 1, 2026" assumes UTC (west of it the local day is Dec 31).
const originalTimezone = process.env.TZ;
beforeAll(() => { process.env.TZ = 'UTC'; });
afterAll(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

describe('AnnouncementsPage', () => {
  it('requests page 1 of 25 and shows the announcement row with its derived defaults and totals', () => {
    const { getByText, getAllByText } = wrap(<AnnouncementsPage />);

    expect(useAnnouncementsMock).toHaveBeenCalledWith(undefined, { page: 1, limit: 25 });
    expect(getByText('One')).toBeInTheDocument();
    expect(getByText('Jan 1, 2026')).toBeInTheDocument();
    expect(getByText('Draft')).toBeInTheDocument();
    expect(getByText('All')).toBeInTheDocument();
    expect(getByText('Showing 1 of 26 announcements (page 1)')).toBeInTheDocument();
    expect(getAllByText('26').length).toBeGreaterThan(0);
  });

  it('requests the next server page', () => {
    const { getByRole } = wrap(<AnnouncementsPage />);

    fireEvent.click(getByRole('button', { name: 'Next page' }));

    expect(useAnnouncementsMock).toHaveBeenLastCalledWith(undefined, {
      page: 2,
      limit: 25,
    });
  });
});
