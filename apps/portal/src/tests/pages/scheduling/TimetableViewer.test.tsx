import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { mockSlots } = vi.hoisted(() => ({
  mockSlots: vi.fn((..._args: unknown[]) => ({ data: [] as unknown[], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }))
}));
let slotsError: Error | null = null;

vi.mock('@/hooks/useTimetable', () => ({ useTimetableSlots: (...args: unknown[]) => slotsError ? ({ data: [], isLoading: false, error: slotsError, refetch: vi.fn() }) : mockSlots(...args) }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import TimetableViewer from '@/pages/scheduling/TimetableViewer';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TimetableViewer', () => {
  it('INV-TRUTH-001: distinguishes a timetable outage from zero entries', () => { slotsError = new Error('offline'); const { getByTestId, queryByText } = wrap(<TimetableViewer />); expect(getByTestId('read-error')).toBeTruthy(); expect(queryByText('Class Entries')).toBeNull(); slotsError = null; });
  beforeEach(() => {
    mockSlots.mockReturnValue({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<TimetableViewer />);
    expect(container).toBeTruthy();
  });

  it('coerces a raw ISO @db.Time value to HH:mm in the class tab time column', () => {
    mockSlots.mockReturnValue({
      data: [{
        id: 'e1', day_of_week: 'monday', period_number: 1,
        start_time: '1970-01-01T08:30:00.000Z', end_time: '1970-01-01T09:15:00.000Z',
        room: 'R1', subjects: { name: 'Math', code: 'M' }, class_sections: { name: 'Grade 5A' }, staff: null,
      }],
      isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
    });
    const { getByPlaceholderText, getByText, queryByText } = wrap(<TimetableViewer />);
    fireEvent.change(getByPlaceholderText('Enter class ID...'), { target: { value: 'c123' } });
    // The time column must show HH:mm, never the raw ISO datetime.
    expect(getByText('08:30 - 09:15')).toBeTruthy();
    expect(queryByText(/1970-01-01T08:30/)).toBeNull();
  });

  // #33: the "Periods" card was `Math.max(...[], 0) || 8` and the "Days" card was
  // the literal 5 — two asserted figures sitting in the same grid as two counted
  // ones. An unmeasured figure must read as an em dash, never as a number.
  it('shows an em dash, not a fabricated 8 periods / 5 days, for an empty timetable', () => {
    const { getAllByTestId, container } = wrap(<TimetableViewer />);
    const cards = getAllByTestId('card');
    const periods = cards.find((c) => c.textContent?.startsWith('Periods'));
    const days = cards.find((c) => c.textContent?.startsWith('Days'));
    expect(periods?.textContent).toBe('Periods\u2014');
    expect(days?.textContent).toBe('Days\u2014');
    // No stray 8 or 5 anywhere in the summary grid.
    expect(container.textContent).not.toContain('Periods8');
    expect(container.textContent).not.toContain('Days5');
  });

  it('derives Days and Periods from the fetched rows, including a Saturday', () => {
    mockSlots.mockReturnValue({
      data: [
        { id: 'e1', day_of_week: 'monday', period_number: 1, start_time: '08:00', end_time: '09:00', room: 'R1', subjects: null, class_sections: null, staff: null },
        { id: 'e2', day_of_week: 'Monday', period_number: 6, start_time: '12:00', end_time: '13:00', room: 'R1', subjects: null, class_sections: null, staff: null },
        { id: 'e3', day_of_week: 'saturday', period_number: 3, start_time: '08:00', end_time: '09:00', room: 'R2', subjects: null, class_sections: null, staff: null },
      ],
      isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
    });
    const { getAllByTestId } = wrap(<TimetableViewer />);
    const cards = getAllByTestId('card');
    const periods = cards.find((c) => c.textContent?.startsWith('Periods'));
    const days = cards.find((c) => c.textContent?.startsWith('Days'));
    // Highest period actually scheduled is 6 — not the hard-coded 8.
    expect(periods?.textContent).toBe('Periods6');
    // Two DISTINCT days (monday/Monday collapse), and Saturday counts — not 5.
    expect(days?.textContent).toBe('Days2');
  });

  it('sorts a Saturday row after Friday instead of ahead of Monday', () => {
    mockSlots.mockReturnValue({
      data: [
        { id: 'sat', day_of_week: 'saturday', period_number: 1, start_time: '08:00', end_time: '09:00', room: 'R2', subjects: { name: 'Games', code: 'G' }, class_sections: null, staff: null },
        { id: 'mon', day_of_week: 'monday', period_number: 1, start_time: '08:00', end_time: '09:00', room: 'R1', subjects: { name: 'Maths', code: 'M' }, class_sections: null, staff: null },
      ],
      isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
    });
    const { getByPlaceholderText, getAllByTestId } = wrap(<TimetableViewer />);
    fireEvent.change(getByPlaceholderText('Enter class ID...'), { target: { value: 'c123' } });
    // DAY_ORDER used to stop at friday, so saturday scored indexOf === -1 and
    // sorted BEFORE monday.
    const rows = getAllByTestId('tablerow').filter((r) => /monday|saturday/i.test(r.textContent ?? ''));
    expect(rows[0].textContent).toContain('monday');
    expect(rows[1].textContent).toContain('saturday');
  });

  it('renders class name from the class_sections relation in the teacher tab', () => {
    mockSlots.mockReturnValue({
      data: [{
        id: 'e1', day_of_week: 'monday', period_number: 1, start_time: '08:00', end_time: '09:00',
        room: 'R1', subjects: { name: 'Math', code: 'M' }, class_sections: { name: 'Grade 5A' }, staff: null,
      }],
      isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
    });
    const { getByPlaceholderText, getByText } = wrap(<TimetableViewer />);
    // Reveal the teacher timetable table by supplying a teacher id.
    fireEvent.change(getByPlaceholderText('Enter teacher/staff ID...'), { target: { value: 't123' } });
    // The Class column must read from class_sections.name (backend include), not the legacy `classes` key.
    expect(getByText('Grade 5A')).toBeTruthy();
  });
});
