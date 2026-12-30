import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const wire = vi.hoisted(() => ({
  slots: [] as unknown[],
  records: [] as unknown[],
}));
const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: tenant.timezone },
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useTimetable', () => ({
  useTeacherTimetable: () => ({ data: wire.slots, isLoading: false, error: null, refetch: vi.fn() })
}));

/**
 * The REAL shape of useAttendance's single return. The page destructured
 * `data`, which this hook has never had — its records live under
 * `attendanceRecords` — and the old stub, by offering `data`, made that bug
 * unobservable here. A stub must expose what the subject actually exposes.
 */
vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: () => ({
    attendanceRecords: wire.records,
    pagination: { total: wire.records.length, page: 1, limit: 25, hasMore: false },
    isLoading: false,
    error: null,
    markAttendance: vi.fn(),
    createAttendanceSession: vi.fn(),
    updateAttendance: vi.fn(),
    deleteAttendance: vi.fn(),
    bulkUpsertAttendance: vi.fn(),
    isMarking: false,
    isUpdating: false,
    isDeleting: false,
  }),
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input data-testid="input" {...props} />
}));

import TeacherAttendance from '@/pages/teacher/TeacherAttendance';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const TODAY = new Date().toISOString().slice(0, 10);

beforeEach(() => {
  wire.slots = [];
  wire.records = [];
  tenant.timezone = 'Africa/Nairobi';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('TeacherAttendance', () => {
  it('shows the Attendance header and the no-classes state when the teacher has no timetable slots', () => {
    const { getByTestId, getByText } = wrap(<TeacherAttendance />);
    expect(getByTestId('pageheader').getAttribute('title')).toBe('Attendance');
    expect(getByText('No classes scheduled for this date')).toBeTruthy();
    expect(getByText(/^No classes scheduled for [A-Z][a-z]+ \d{1,2}, \d{4}$/)).toBeTruthy();
  });

  /**
   * `const { data: attendanceSessions } = useAttendance(...)` — the hook has no
   * `data` key, so attendanceSessions was permanently undefined: every class
   * read as unmarked however many registers had been submitted, and Today's
   * Summary never rendered at all.
   */
  it("REGRESSION: Today's Summary appears when registers exist", () => {
    wire.records = [
      { id: 'ar-1', class_id: 'c-1', date: TODAY, created_at: TODAY, updated_at: TODAY },
    ];
    const { getByText } = wrap(<TeacherAttendance />);
    expect(getByText("Today's Summary")).toBeTruthy();
  });

  it('shows no summary when nothing has been marked', () => {
    const { queryByText } = wrap(<TeacherAttendance />);
    expect(queryByText("Today's Summary")).toBeNull();
  });

  it('seeds and renders the attendance @db.Date in the tenant calendar', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    tenant.timezone = 'Pacific/Kiritimati'; // Saturday Aug 22; UTC is Friday Aug 21.
    // The backend stores timetable day_of_week as a day NAME (VARCHAR), and the
    // hook's TimetableEntryWithDetails types it as `string`; class/section fields
    // are class_section_id + class_sections. Match that real hook shape.
    wire.slots = [{
      day_of_week: 'saturday',
      class_section_id: 'c-saturday',
      start_time: '09:00',
      end_time: '10:00',
      class_sections: { name: 'Saturday Class' },
      subjects: { name: 'Mathematics' },
    }];

    const { getByText, getByTestId } = wrap(<TeacherAttendance />);

    // INV-TIME-001: neither UTC seeding nor viewer parsing may move this day.
    expect(getByTestId('input')).toHaveAttribute('value', '2026-08-22');
    expect(getByText('Classes for Saturday, August 22, 2026')).toBeTruthy();
    expect(getByText('Saturday Class')).toBeTruthy();
  });
});
