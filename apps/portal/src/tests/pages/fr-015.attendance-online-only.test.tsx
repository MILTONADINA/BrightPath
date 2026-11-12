// Row FR-015 (LB-07-ATTENDANCE, OWNER-UX-001-Q2, LB-06-F16, LB-18): in the first
// profile the portal register is online-only. Asserts: there is no
// mark-all-present control and no default-present (every learner starts
// unmarked); an incomplete register cannot be saved; on connectivity loss Save
// is disabled, the page says nothing is saved, no commit is attempted and
// nothing is written to localStorage, sessionStorage or IndexedDB.
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { draftFromRoster } from '@/pages/attendance-configured-submit';
import { isAttendanceBulkMarkingApproved } from '@/pages/attendance-bulk-mark';

const fx = vi.hoisted(() => ({
  online: true,
  submit: vi.fn(),
  tableProps: null as any,
}));

const roster = [
  { learner_id: 'l1', status: 'UNMARKED' as const },
  { learner_id: 'l2', status: 'UNMARKED' as const },
];
const enrollments = [
  { student_id: 'l1', class_sections: { name: 'P4 Blue' }, students: { admission_number: 'A1', profiles: { full_name: 'Ama Mensah' } } },
  { student_id: 'l2', class_sections: { name: 'P4 Blue' }, students: { admission_number: 'A2', profiles: { full_name: 'Kofi Boateng' } } },
];

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ classId: 'class-1' }), useSearchParams: () => [new URLSearchParams('date=2026-11-10'), vi.fn()] };
});

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Accra' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({ useStableTenantDay: () => '2026-11-10' }));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({ data: enrollments, isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/hooks/useOffline', () => ({
  useNetworkStatus: () => ({ isOnline: fx.online }),
}));

vi.mock('@/pages/useConfiguredAttendanceSession', () => ({
  sessionVersionKey: (s: { id: string; roster_version: number }) => `${s.id}:${s.roster_version}`,
  useConfiguredAttendanceSession: () => ({
    state: 'ready',
    session: { id: 's1', roster_version: 3, policy_version_id: 'p1' },
    roster,
    enabledStatuses: ['present', 'absent'],
    isSubmitting: false,
    conflictData: null,
    submit: fx.submit,
    resolveConflict: vi.fn(),
    dismissConflict: vi.fn(),
  }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboardlayout">{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/attendance/ConflictResolutionDialog', () => ({
  ConflictResolutionDialog: () => null,
}));
vi.mock('@/pages/MarkAttendanceTable', () => ({
  AttendanceTable: (props: any) => {
    fx.tableProps = props;
    return <div data-testid="AttendanceTable" />;
  },
  AttendanceStatsCards: () => <div data-testid="AttendanceStatsCards" />,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import MarkAttendance from '@/pages/MarkAttendance';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter><MarkAttendance /></MemoryRouter></QueryClientProvider>,
  );
};

const saveButton = () => screen.getByRole('button', { name: /save attendance/i });

describe('FR-015 portal attendance is online-only', () => {
  // localStorage and sessionStorage share Storage.prototype.setItem.
  let storageSet: ReturnType<typeof vi.spyOn>;
  let idbOpen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fx.online = true;
    fx.submit.mockReset().mockResolvedValue({ kind: 'committed' });
    fx.tableProps = null;
    storageSet = vi.spyOn(Storage.prototype, 'setItem');
    idbOpen = vi.fn();
    vi.stubGlobal('indexedDB', { open: idbOpen, deleteDatabase: vi.fn() });
  });

  afterEach(() => {
    storageSet.mockRestore();
    vi.unstubAllGlobals();
  });

  it('has no mark-all-present control: bulk marking is not approved', () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
    wrap();
    expect(screen.queryByText(/mark all/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /present/i })).toBeNull();
  });

  it('defaults no learner to present: the draft starts unmarked', () => {
    expect(Object.values(draftFromRoster(roster)).map((e) => e.status)).toEqual(['unmarked', 'unmarked']);
    wrap();
    const statuses = Object.values(fx.tableProps.attendance as Record<string, { status: string }>).map((e) => e.status);
    expect(statuses).toEqual(['unmarked', 'unmarked']);
  });

  it('cannot save an incomplete register even while online', () => {
    wrap();
    expect(saveButton()).toBeDisabled();
    expect(screen.getByText(/not marked/i)).toBeInTheDocument();
    fireEvent.click(saveButton());
    expect(fx.submit).not.toHaveBeenCalled();
  });

  it('on connectivity loss disables Save, says nothing is saved, and stores nothing locally', () => {
    fx.online = false;
    wrap();
    // Mark every learner deliberately so only connectivity blocks the save.
    // Re-read the props after each update: the handler closes over the draft.
    act(() => fx.tableProps.onStatusChange('l1', 'present'));
    act(() => fx.tableProps.onStatusChange('l2', 'absent'));
    expect(screen.queryByText(/not marked/i)).toBeNull();
    expect(screen.getByText(/nothing is saved until you reconnect/i)).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    fireEvent.click(saveButton());
    expect(fx.submit).not.toHaveBeenCalled();
    expect(storageSet).not.toHaveBeenCalled();
    expect(idbOpen).not.toHaveBeenCalled();
  });
});
