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

const state = vi.hoisted(() => ({
  events: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => ({ data: state.events, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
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

import CalendarEventsManager from '@/pages/calendar/CalendarEventsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CalendarEventsManager', () => {
  beforeEach(() => {
    state.events = Array.from({ length: 21 }, (_, index) => ({
      id: `event-${index + 1}`,
      title: `Monthly event ${index + 1}`,
      start_date: '2026-07-15T00:00:00.000Z',
    }));
  });

  afterEach(() => vi.useRealTimers());

  it('renders without crashing', () => {
    const { container } = wrap(<CalendarEventsManager />);
    expect(container).toBeTruthy();
  });

  it('renders every event returned for the selected month', () => {
    const { getByText } = wrap(<CalendarEventsManager />);

    expect(getByText('Monthly event 21')).toBeTruthy();
  });

  it('counts an event dated today as upcoming for the whole tenant day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T06:00:00.000Z'));
    state.events = [{
      id: 'today-event',
      title: 'Tenant day event',
      start_date: '2026-08-21T00:00:00.000Z',
    }];

    const { getByText } = wrap(<CalendarEventsManager />);

    // R121-15 — INV-TIME-001: 09:00 EAT is not after the @db.Date day.
    expect(getByText('Upcoming').closest('[data-testid="card"]')).toHaveTextContent('1');
    expect(getByText('Past').closest('[data-testid="card"]')).toHaveTextContent('0');
  });
});
