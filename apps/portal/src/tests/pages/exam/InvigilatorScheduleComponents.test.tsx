import { beforeEach, describe, it, expect, vi } from 'vitest';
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  // R59: a controllable mock — AllInvigilationAssignments renders the name via
  // the child InvigilatorsList, which reads this hook (NOT the timetable prop).
  useInvigilatorAssignments: vi.fn(() => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() })),
  useAssignInvigilator: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}));

vi.mock('@/components/shared/Selectors', () => ({
  StaffSelector: (props: any) => <div data-testid="staffselector" {...props} />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

import {
  MyInvigilationSchedule,
  AllInvigilationAssignments,
  UnassignedExams,
  AssignInvigilatorDialog,
} from '@/pages/exam/InvigilatorScheduleComponents';
import { useInvigilatorAssignments } from '@/hooks/queries/useAdvancedFeatures';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockEntry = {
  id: 'e1',
  exam_date: '2025-03-10',
  start_time: '09:00',
  end_time: '11:00',
  venue: 'Hall A',
  subjects: { name: 'Mathematics' },
  grade_levels: { name: 'Form 3' },
  invigilator_assignments: [],
};

// REAL backend shape: getInvigilatorAssignments returns
// staff:{ users:{ first_name, last_name } } — NOT users.profiles.full_name.
// REAL backend shape: the Prisma include exposes the timetable relation under
// its model name — `exam_timetable_entries` (plural), NOT `exam_timetable_entry`.
const mockAssignment = {
  id: 'inv1',
  exam_timetable_entries: mockEntry,
  staff: { users: { first_name: 'John', last_name: 'Doe' } },
  role: 'invigilator' as const,
  room: 'Room 1',
};

beforeEach(() => {
  vi.mocked(useInvigilatorAssignments).mockReturnValue({
    data: [], isLoading: false, isError: false, refetch: vi.fn(),
  } as never);
});

describe('MyInvigilationSchedule', () => {
  it('renders empty state when no schedule', () => {
    const { getByTestId } = wrap(<MyInvigilationSchedule schedule={[]} />);
    expect(getByTestId('card')).toBeTruthy();
  });

  it('renders assignments (subject + formatted date from plural relation key)', () => {
    const { getByText } = wrap(<MyInvigilationSchedule schedule={[mockAssignment as any]} />);
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('Mar 10, 2025')).toBeTruthy();
  });

  // `exam_date` is `DateTime @db.Date` (backend/prisma/schema.prisma:2111), and
  // Prisma serialises a calendar day to UTC midnight. Rendering it must NOT
  // convert to the viewer's timezone: west of UTC that showed the day before.
  it('renders the Prisma @db.Date wire value on its own calendar day', () => {
    const utcMidnight = {
      ...mockAssignment,
      exam_timetable_entries: { ...mockEntry, exam_date: '2025-03-10T00:00:00.000Z' },
    };
    const { getByText } = wrap(<MyInvigilationSchedule schedule={[utcMidnight as any]} />);
    expect(getByText('Mar 10, 2025')).toBeInTheDocument();
  });

  // Regression: a row without the timetable relation must render an em-dash,
  // NOT crash via new Date(undefined) inside date-fns format().
  it('renders em-dash when the timetable relation is missing', () => {
    const bare = { id: 'inv2', role: 'relief' as const, room: 'Room 2' };
    const { getByText } = wrap(<MyInvigilationSchedule schedule={[bare as any]} />);
    expect(getByText('—')).toBeTruthy();
  });
});

describe('AllInvigilationAssignments', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AllInvigilationAssignments timetable={[mockEntry as any]} />);
    expect(container).toBeTruthy();
  });

  it('labels a successfully empty timetable without claiming assignment completeness', () => {
    wrap(<AllInvigilationAssignments timetable={[]} />);
    expect(screen.getByText('No exams are scheduled')).toBeInTheDocument();
    expect(screen.queryByText('No invigilators assigned')).not.toBeInTheDocument();
  });

  it('renders a per-entry outage with retry instead of No invigilators assigned', () => {
    const refetch = vi.fn();
    vi.mocked(useInvigilatorAssignments).mockReturnValue({
      data: undefined, isLoading: false, isError: true, error: new Error('entry-offline-tagged'), refetch,
    } as never);

    wrap(<AllInvigilationAssignments timetable={[mockEntry as any]} />);

    expect(screen.getByText('Unable to load invigilators')).toBeInTheDocument();
    expect(screen.queryByText('No invigilators assigned')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry invigilators' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('preserves No invigilators assigned after a successful empty response', () => {
    wrap(<AllInvigilationAssignments timetable={[mockEntry as any]} />);
    expect(screen.getByText('No invigilators assigned')).toBeInTheDocument();
  });

  // Regression: InvigilatorsList resolves the name from the REAL backend shape
  // staff.users.first_name + last_name. The old render read
  // staff.users.profiles.full_name (a fabricated path), so the invigilator name
  // was always blank against live data.
  it('renders invigilator name from staff.users.first_name/last_name', () => {
    // InvigilatorsList resolves the name via the useInvigilatorAssignments hook,
    // so feed the REAL backend row (staff.users.first_name/last_name) through it.
    vi.mocked(useInvigilatorAssignments).mockReturnValue({ data: [mockAssignment], isLoading: false } as never);
    const { getByText } = wrap(<AllInvigilationAssignments timetable={[mockEntry as any]} />);
    expect(getByText('John Doe')).toBeTruthy();
  });

  it('renders the canonical staff.profiles.full_name projection', () => {
    vi.mocked(useInvigilatorAssignments).mockReturnValue({
      data: [{ ...mockAssignment, staff: { profiles: { full_name: 'Amina Otieno' } } }],
      isLoading: false,
    } as never);

    const { getByText } = wrap(<AllInvigilationAssignments timetable={[mockEntry as any]} />);

    expect(getByText('Amina Otieno')).toBeTruthy();
  });

  // Regression: @db.Time start/end serialize as ISO strings; the UI must render
  // HH:mm, not the raw `1970-01-01T09:00:00.000Z`. formatDbTime slices the time
  // out without a `new Date` reparse (which would timezone-shift a time-of-day).
  it('formats @db.Time ISO start/end to HH:mm and never leaks raw ISO', () => {
    const isoEntry = { ...mockEntry, start_time: '1970-01-01T09:00:00.000Z', end_time: '1970-01-01T11:30:00.000Z' };
    const { container } = wrap(<AllInvigilationAssignments timetable={[isoEntry as any]} />);
    expect(container.textContent).toContain('09:00');
    expect(container.textContent).toContain('11:30');
    expect(container.textContent).not.toContain('1970');
    expect(container.textContent).not.toContain('.000Z');
  });
});

describe('UnassignedExams', () => {
  it('renders all assigned message when all have invigilators', () => {
    const assigned = { ...mockEntry, invigilator_assignments: { count: 1 } };
    wrap(<UnassignedExams timetable={[assigned as any]} onAssign={vi.fn()} />);
    expect(screen.getByText('All exams have invigilators assigned')).toBeInTheDocument();
  });

  it('does not claim all exams are assigned when no exams exist', () => {
    wrap(<UnassignedExams timetable={[]} onAssign={vi.fn()} />);
    expect(screen.getByText('No exams are scheduled')).toBeInTheDocument();
    expect(screen.queryByText('All exams have invigilators assigned')).not.toBeInTheDocument();
  });

  it('renders unassigned exam cards', () => {
    const { getAllByTestId } = wrap(<UnassignedExams timetable={[mockEntry as any]} onAssign={vi.fn()} />);
    expect(getAllByTestId('card').length).toBeGreaterThan(0);
  });
});

describe('AssignInvigilatorDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <AssignInvigilatorDialog open={false} onOpenChange={vi.fn()} examEntry={null} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <AssignInvigilatorDialog open={true} onOpenChange={vi.fn()} examEntry={mockEntry as any} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });
});
