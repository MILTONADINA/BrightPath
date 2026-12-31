/**
 * R121-06 / INV-TRUTH-002 — the Sports Coach dashboard's "This Week's Training"
 * card mapped a three-element literal (Monday/Wednesday/Friday 3:30 PM with
 * invented focus areas) and rendered it under the school's own heading. Every
 * tenant saw the identical schedule whether or not a single session existed.
 *
 * These tests pin the honest behaviour:
 *   - the invented rows are never rendered,
 *   - rows come from the tenant's own sports events for the current week,
 *   - a failed read renders a distinct alert, NOT "nothing scheduled".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { addDays, addHours, startOfWeek } from 'date-fns';

const state = vi.hoisted(() => ({
  events: [] as Record<string, unknown>[],
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Coach' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/hooks/useSports', () => ({
  useSportsStats: () => ({
    data: { teams: 0, athletes: 0, upcomingEvents: 0, recentWins: 0 },
    isLoading: false,
  }),
  useSportsTeams: () => ({ data: [], isLoading: false }),
  useSportsEvents: (upcoming = true) =>
    upcoming
      ? {
          data: state.isError ? undefined : state.events,
          isLoading: state.isLoading,
          isError: state.isError,
          refetch: state.refetch,
        }
      : { data: [], isLoading: false, isError: false, refetch: vi.fn() },
  useCreateSportsEvent: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateSportsTeam: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsList: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsTrigger: ({ children, ...p }: any) => <button {...p}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...p }: any) => <button {...p}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span {...p}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (p: any) => <input {...p} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  DialogDescription: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  DialogHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  DialogTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  DialogFooter: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  SelectContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  SelectItem: ({ children, value, ...p }: any) => (
    <div data-value={value} {...p}>
      {children}
    </div>
  ),
  SelectTrigger: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  SelectValue: ({ placeholder, ...p }: any) => (
    <span {...p}>{placeholder}</span>
  ),
}));

import SportsCoachDashboard from '@/pages/support/sports/Dashboard';
import { selectWeekTrainingSessions } from '@/pages/support/sports/training-week';
import type { SportsEvent } from '@/lib/api/sports';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SportsCoachDashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/** Tuesday of the current week at 16:00 local time. */
const thisWeekTuesday = addHours(
  addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 1),
  16,
);

const FABRICATED = [
  'Endurance Training',
  'Technical Drills',
  'Match Simulation',
];

describe("Sports dashboard — This Week's Training", () => {
  beforeEach(() => {
    state.events = [];
    state.isLoading = false;
    state.isError = false;
    state.refetch.mockClear();
  });

  it('never renders the invented Monday/Wednesday/Friday schedule', () => {
    wrap();
    for (const text of FABRICATED) expect(screen.queryByText(text)).toBeNull();
  });

  it('says nothing is scheduled when the school has no training sessions this week', () => {
    wrap();
    expect(screen.getByTestId('training-week-empty')).toBeTruthy();
    expect(
      screen.getByText('No training sessions scheduled this week.'),
    ).toBeTruthy();
    expect(screen.queryByTestId('training-week-list')).toBeNull();
  });

  it("renders the tenant's own practice sessions for the current week", () => {
    state.events = [
      {
        id: 'e1',
        tenant_id: 't1',
        team_id: 'tm1',
        event_type: 'practice',
        sport: 'practice',
        name: 'Sprint intervals',
        event_date: thisWeekTuesday.toISOString(),
      },
      {
        id: 'e2',
        tenant_id: 't1',
        team_id: 'tm1',
        event_type: 'match',
        sport: 'football',
        name: 'Derby',
        event_date: thisWeekTuesday.toISOString(),
      },
    ];
    wrap();
    const training = screen.getByTestId('training-week-list');
    expect(within(training).getByText('Sprint intervals')).toBeTruthy();
    expect(within(training).getByText('Tuesday')).toBeTruthy();
    // A match is not a training session — it must not be relabelled as one.
    expect(within(training).queryByText('Derby')).toBeNull();
    expect(screen.queryByTestId('training-week-empty')).toBeNull();
  });

  it('shows a distinct alert (not an empty schedule) when the read fails', () => {
    state.isError = true;
    wrap();
    expect(screen.getByTestId('training-week-error')).toBeTruthy();
    expect(screen.queryByTestId('training-week-empty')).toBeNull();
    expect(screen.queryByTestId('training-week-list')).toBeNull();
    for (const text of FABRICATED) expect(screen.queryByText(text)).toBeNull();
    // Fixtures must not read as "no upcoming fixtures" on the same failed read.
    expect(screen.getByTestId('fixtures-error')).toBeTruthy();
    expect(screen.queryByText('No upcoming fixtures')).toBeNull();
  });
});

describe('selectWeekTrainingSessions', () => {
  const ev = (over: Partial<SportsEvent>): SportsEvent =>
    ({
      id: 'x',
      tenant_id: 't1',
      team_id: 'tm1',
      event_type: 'practice',
      event_date: thisWeekTuesday.toISOString(),
      ...over,
    }) as SportsEvent;

  it('returns an empty list for undefined input', () => {
    expect(selectWeekTrainingSessions(undefined)).toEqual([]);
  });

  it('drops events outside the current week', () => {
    const next = addDays(thisWeekTuesday, 8).toISOString();
    expect(
      selectWeekTrainingSessions([ev({ id: 'a', event_date: next })]),
    ).toEqual([]);
  });

  it('drops events with no or invalid date', () => {
    expect(
      selectWeekTrainingSessions([
        ev({ id: 'a', event_date: '' }),
        ev({ id: 'b', event_date: 'not-a-date' }),
      ]),
    ).toEqual([]);
  });

  it('orders sessions by start time and labels them from real fields', () => {
    const later = addHours(thisWeekTuesday, 2).toISOString();
    const rows = selectWeekTrainingSessions([
      ev({ id: 'late', name: 'Cool down', event_date: later }),
      ev({ id: 'early', name: 'Warm up' }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(['early', 'late']);
    expect(rows[0].focus).toBe('Warm up');
    expect(rows[0].day).toBe('Tuesday');
  });

  it('falls back to the stored event type when the event has no name', () => {
    const rows = selectWeekTrainingSessions([
      ev({ id: 'a', event_type: 'training', name: null }),
    ]);
    expect(rows[0].focus).toBe('training');
  });
});
