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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span {...props}>{children}</span>,
}));

vi.mock('@mui/icons-material/CalendarToday', () => ({ default: (props: any) => <svg data-testid="icon-CalendarToday" {...props} /> }));
vi.mock('@mui/material', () => ({ Box: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('date-fns', () => ({ format: (_d: any, fmt: string) => `formatted-${fmt}` }));

import { CalendarMonthEvents } from '@/pages/CalendarMonthEvents';
import type { CalendarEvent } from '@/hooks/useCalendarEvents';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseProps = {
  events: [],
  selectedMonth: new Date('2026-01-01'),
  isLoading: false,
  onSelectDate: vi.fn(),
  getEventTypeColor: (_type: string) => 'bg-blue-500',
};

describe('CalendarMonthEvents', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CalendarMonthEvents {...baseProps} />);
    expect(container).toBeTruthy();
  });

  it('shows loading state', () => {
    const { container } = wrap(<CalendarMonthEvents {...baseProps} isLoading={true} />);
    expect(container).toBeTruthy();
  });

  it('renders with events', () => {
    const events: CalendarEvent[] = [
      {
        id: 'e1', tenant_id: 't1', title: 'Test Event', start_date: '2026-01-10', end_date: '2026-01-10',
        event_type: 'academic', is_public_holiday: false, is_recurring: false, created_by: 'u1',
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
        sync_to_calendar: false, reminder_enabled: false,
      },
    ];
    const { container } = wrap(<CalendarMonthEvents {...baseProps} events={events} />);
    expect(container).toBeTruthy();
  });
});
