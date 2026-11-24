/**
 * R120-22 / R120-23 — INV-TRUTH-001 (an error MUST NOT be rendered as data).
 *
 * Both parent pages derive `children` as `childrenData?.map(...) || []`, so a
 * rejected GET /parents/:id/children collapses to an empty array. ParentHome's
 * `criticalError` even tested `!children` — `![]` is always false, so its
 * ErrorState was unreachable dead code. The parent was told "No children linked
 * to your account" / "No children found. Please contact the school administrator"
 * during an outage — and a 403 from parents.controller.ts raises no toast and is
 * not retried by the query client, so nothing else on screen contradicted it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({
  childrenError: null as Error | null,
  childrenData: undefined as unknown,
  refetchChildren: vi.fn(),
  refetchUnread: vi.fn(),
  refetchUpcoming: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Parent' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({
    data: state.childrenData,
    isLoading: false,
    isError: !!state.childrenError,
    error: state.childrenError,
    refetch: state.refetchChildren,
  }),
  useStudentFeeSummaryDashboard: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }),
}));

// G-04: ParentHome reads the server-derived live learner set, which carries
// learner ids and purposes only. The same refusal/empty rows drive it so the
// INV-TRUTH-001 assertions below stay about the query's error, not an array.
vi.mock('@/hooks/useParent/learners', () => ({
  useMyLearners: () => ({
    data: state.childrenError
      ? undefined
      : Array.isArray(state.childrenData)
        ? state.childrenData.map((_: unknown, index: number) => ({
            learner_id: `learner-${index}`,
            organization_id: 'org-1',
            purposes: ['guardian', 'payer'],
          }))
        : undefined,
    isLoading: false,
    error: state.childrenError,
    refetch: state.refetchChildren,
  }),
}));

vi.mock('@/hooks/useStudentStats', async (importOriginal) => {
  const mod = (await importOriginal()) as Record<string, unknown>;
  return { ...mod, useStudentStats: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }) };
});
// The real useUnreadMessages returns a full useQuery result. Omitting `refetch`
// made ParentHome's retry throw `refetchUnread is not a function` as an
// UNCAUGHT exception — a mock that omits a member the real thing has
// (INV-VERIFY-025).
vi.mock('@/hooks/useCommunication', () => ({
  useUnreadMessages: () => ({
    data: [],
    error: null,
    refetch: state.refetchUnread,
  }),
}));
vi.mock('@/hooks/useCalendarEvents', () => ({
  useStudentUpcomingEvents: () => ({
    data: [],
    error: null,
    refetch: state.refetchUpcoming,
  }),
}));
vi.mock('@/hooks/useAttendanceStats', () => ({ useStudentAttendanceStats: () => ({ data: { present: 0, absent: 0, late: 0, attendanceRate: 0 } }) }));
vi.mock('@/lib/api/student-portal', () => ({ studentPortalService: { getTerms: vi.fn().mockResolvedValue([]) } }));
vi.mock('@/lib/api/grades', () => ({
  fetchStudentGrades: vi.fn().mockResolvedValue([]),
  // ParentHome letters its term average from the school's own bands.
  fetchEffectiveGradeScale: vi.fn().mockResolvedValue([]),
}));

import ParentHome from '@/pages/parent/ParentHome';
import ChildGrades from '@/pages/parent/ChildGrades';

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('parent pages: a failed children read is not "no children" (R120-22, R120-23)', () => {
  beforeEach(() => {
    state.childrenError = new Error('Request failed with status code 403');
    state.childrenData = undefined;
    state.refetchChildren.mockClear();
    state.refetchUnread.mockClear();
    state.refetchUpcoming.mockClear();
  });

  it('ParentHome shows a retryable error instead of "No children linked to your account"', () => {
    wrap(<ParentHome />);

    expect(screen.queryByText(/No children linked to your account/i)).toBeNull();
    expect(screen.queryByText(/contact the school to link/i)).toBeNull();

    const retry = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retry);
    // ...and the retry must preserve and exercise every consumed query-result
    // member, not reload the window or stop at the first incomplete double.
    expect(state.refetchChildren).toHaveBeenCalled();
    expect(state.refetchUnread).toHaveBeenCalled();
    expect(state.refetchUpcoming).toHaveBeenCalled();
  });

  it('ChildGrades shows a retryable error instead of "No children found"', () => {
    wrap(<ChildGrades />);

    expect(screen.queryByText(/No children found/i)).toBeNull();
    expect(screen.queryByText(/contact the school administrator/i)).toBeNull();

    const retry = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retry);
    expect(state.refetchChildren).toHaveBeenCalled();
  });

  it('keeps the genuine empty state when the read succeeds with zero children', () => {
    state.childrenError = null;
    state.childrenData = [];

    wrap(<ParentHome />);
    expect(screen.getByText(/No children linked to your account/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('keeps the genuine empty state on ChildGrades when the read succeeds with zero children', () => {
    state.childrenError = null;
    state.childrenData = [];

    wrap(<ChildGrades />);
    expect(screen.getByText(/No children found/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });
});
