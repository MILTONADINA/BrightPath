/**
 * P3 build plan step 7 — portal half (matrix rows G-04, G-05, P-02, X-01).
 *
 * G-04: ParentHome loads "the live learner set and purposes only"
 * (`features/feature-21-identity-relationships.md:318`) from the
 * server-derived `GET /relationships/me/learners`, not from the
 * caller-supplied `/parents/:parentId/children`.
 * P-02: capability follows purpose — a payer who is not a guardian settles
 * delegated fees and reads no attendance; a guardian reads attendance and is
 * shown no fees. Neither direction defaults a capability to true.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  learners: vi.fn(),
  fee: vi.fn(),
  attendance: vi.fn(),
  stats: vi.fn(),
  unread: vi.fn(),
  upcoming: vi.fn(),
  scale: vi.fn(),
}));

const LEARNER_A = '11111111-1111-4111-8111-111111111111';
const LEARNER_B = '22222222-2222-4222-8222-222222222222';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Parent' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

// G-04: the only learner source the page may use.
vi.mock('@/hooks/useParent/learners', () => ({
  useMyLearners: () => h.learners(),
}));

// The legacy parent-children hook and its read must not exist on this page.
vi.mock('@/hooks/useStudents', () => ({
  useStudentFeeSummaryDashboard: (learnerId: string) => h.fee(learnerId),
}));

vi.mock('@/hooks/useStudentStats', () => ({ useStudentStats: (...args: unknown[]) => h.stats(...args) }));
vi.mock('@/hooks/useCommunication', () => ({ useUnreadMessages: () => h.unread() }));
vi.mock('@/hooks/useCalendarEvents', () => ({ useStudentUpcomingEvents: () => h.upcoming() }));
vi.mock('@/hooks/useAttendanceStats', () => ({
  useStudentAttendanceStats: (learnerId: string) => h.attendance(learnerId),
}));
vi.mock('@/lib/api/student-portal', () => ({ studentPortalService: { getTerms: vi.fn().mockResolvedValue([]) } }));
vi.mock('@/lib/api/grades', () => ({
  fetchEffectiveGradeScale: () => h.scale(),
  fetchStudentStats: vi.fn(),
}));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loadingspinner" /> }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="errorstate" /> }));

import ParentHome from '@/pages/parent/ParentHome';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
);

const page = (items: Array<{ learner_id: string; organization_id: string; purposes: string[] }>, extra: { error?: Error | null } = {}) => ({
  data: extra.error ? undefined : items,
  isLoading: false,
  error: extra.error ?? null,
  refetch: vi.fn(),
});

describe('ParentHome on live relationships (G-04, P-02)', () => {
  beforeEach(() => {
    h.learners.mockReset();
    h.fee.mockReset();
    h.attendance.mockReset();
    h.stats.mockReturnValue({ data: undefined, error: null, refetch: vi.fn() });
    h.unread.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
    h.upcoming.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
    h.scale.mockResolvedValue([]);
    h.fee.mockReturnValue({ data: { summary: { totalInvoiced: 5000, totalPaid: 3000, balance: 2000 } }, error: null, refetch: vi.fn() });
    h.attendance.mockReturnValue({ data: { present: 8, absent: 1, late: 1, attendanceRate: 80 }, error: null, refetch: vi.fn() });
  });

  it('G-04: renders every learner the self-view returns, with its purposes', () => {
    h.learners.mockReturnValue(page([
      { learner_id: LEARNER_A, organization_id: 'aaaa1111-1111-4111-8111-111111111111', purposes: ['guardian'] },
      { learner_id: LEARNER_B, organization_id: 'bbbb2222-2222-4222-8222-222222222222', purposes: ['payer'] },
    ]));

    wrap(<ParentHome />);

    // Each learner appears with only the id and purposes the server sent:
    // both in the picker, and the selected one with its lived purposes.
    expect(screen.getAllByText('Learner 11111111').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Learner 22222222').length).toBeGreaterThan(0);
    expect(screen.getByText('Guardian')).toBeTruthy();
  });

  it('P-02: a payer-only learner reads and shows fees, and no attendance at all', () => {
    h.learners.mockReturnValue(page([
      { learner_id: LEARNER_B, organization_id: 'bbbb2222-2222-4222-8222-222222222222', purposes: ['payer'] },
    ]));

    wrap(<ParentHome />);

    expect(h.fee).toHaveBeenCalledWith(LEARNER_B);
    // The attendance read is disabled, so it is never issued for this learner.
    expect(h.attendance).toHaveBeenCalledWith('');
    expect(h.attendance).not.toHaveBeenCalledWith(LEARNER_B);
    expect(screen.getByText('Payer')).toBeTruthy();
    expect(screen.getAllByText('Attendance is not shared with you').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Fees are not shared with you')).toHaveLength(0);
  });

  it('G-04: a guardian-only learner reads attendance and is shown no fees', () => {
    h.learners.mockReturnValue(page([
      { learner_id: LEARNER_A, organization_id: 'aaaa1111-1111-4111-8111-111111111111', purposes: ['guardian'] },
    ]));

    wrap(<ParentHome />);

    expect(h.attendance).toHaveBeenCalledWith(LEARNER_A);
    expect(h.fee).toHaveBeenCalledWith('');
    expect(h.fee).not.toHaveBeenCalledWith(LEARNER_A);
    expect(screen.getAllByText('Fees are not shared with you').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Attendance is not shared with you')).toHaveLength(0);
  });

  it('G-04: holds every admitted purpose at once — both reads use the learner id', () => {
    h.learners.mockReturnValue(page([
      { learner_id: LEARNER_A, organization_id: 'aaaa1111-1111-4111-8111-111111111111', purposes: ['guardian', 'payer'] },
    ]));

    wrap(<ParentHome />);

    expect(h.attendance).toHaveBeenCalledWith(LEARNER_A);
    expect(h.fee).toHaveBeenCalledWith(LEARNER_A);
  });

  it('FR-014 / P-02: no purpose issues the grade-stats read, so a payer dashboard is not refused', () => {
    h.learners.mockReturnValue(page([
      { learner_id: LEARNER_A, organization_id: 'aaaa1111-1111-4111-8111-111111111111', purposes: ['guardian', 'payer'] },
    ]));

    wrap(<ParentHome />);

    expect(h.stats).toHaveBeenCalled();
    for (const call of h.stats.mock.calls) expect(call[0]).toBe('');
  });

  it('G-05: a refused learner read is an error, not "no children linked"', () => {
    h.learners.mockReturnValue(page([], { error: new Error('403') }));

    wrap(<ParentHome />);

    expect(screen.queryByText(/No children linked to your account/i)).toBeNull();
    expect(screen.getByTestId('errorstate')).toBeTruthy();
  });

  it('G-04: a successful empty live set is the genuine empty state', () => {
    h.learners.mockReturnValue(page([]));

    wrap(<ParentHome />);

    expect(screen.getByText(/No children linked to your account/i)).toBeTruthy();
  });
});
