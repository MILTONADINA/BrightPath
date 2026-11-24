import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Captured props from the (stubbed) child card components + controllable hooks.
const { capture, statsHook, feeHook, attendanceHook, unreadHook, upcomingHook, scaleFetch } = vi.hoisted(() => ({
  capture: { stat: null as any, detail: null as any },
  statsHook: vi.fn(),
  feeHook: vi.fn(),
  attendanceHook: vi.fn(),
  unreadHook: vi.fn(),
  upcomingHook: vi.fn(),
  scaleFetch: vi.fn(),
}));

// The school's OWN bands — GET /grading/scale/effective, the ladder the server
// stamps every stored letter with. 82% is "B" on this scale; the private
// 12-band ladder the dashboard used to carry called it "A-".
vi.mock('@/lib/api/grades', () => ({
  fetchEffectiveGradeScale: (...args: unknown[]) => scaleFetch(...args),
  fetchStudentStats: vi.fn(),
}));

const TENANT_BANDS = [
  { grade: 'A', min_score: 85, max_score: 100, points: 4, description: '' },
  { grade: 'B', min_score: 70, max_score: 84, points: 3, description: '' },
  { grade: 'C', min_score: 55, max_score: 69, points: 2, description: '' },
  { grade: 'D', min_score: 40, max_score: 54, points: 1, description: '' },
  { grade: 'F', min_score: 0, max_score: 39, points: 0, description: '' },
];

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

// G-04: the home reads the server-derived live learner set (no parent id in
// the request). Both purposes are held so the fee and attendance reads run.
vi.mock('@/hooks/useParent/learners', () => ({
  useMyLearners: () => ({ data: [{ learner_id: 'c1', organization_id: 'org-1', purposes: ['guardian', 'payer'] }], isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudentFeeSummaryDashboard: () => feeHook(),
}));

// Only the query hook is stubbed; the mapping (including the letter lookup)
// runs for real against the mocked grade-scale read above.
vi.mock('@/hooks/useStudentStats', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  return { ...mod, useStudentStats: () => statsHook() };
});

vi.mock('@/hooks/useCommunication', () => ({ useUnreadMessages: () => unreadHook() }));
vi.mock('@/hooks/useCalendarEvents', () => ({ useStudentUpcomingEvents: () => upcomingHook() }));
vi.mock('@/hooks/useAttendanceStats', () => ({ useStudentAttendanceStats: () => attendanceHook() }));

vi.mock('@/lib/api/student-portal', () => ({ studentPortalService: { getTerms: vi.fn().mockResolvedValue([]) } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div> }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loadingspinner" /> }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="errorstate" /> }));

vi.mock('@/pages/parent/ParentHomeStatCards', () => ({ ParentHomeStatCards: (props: any) => { capture.stat = props; return <div data-testid="ParentHomeStatCards" />; } }));
vi.mock('@/pages/parent/ParentHomeDetailSections', () => ({ ParentHomeDetailSections: (props: any) => { capture.detail = props; return <div data-testid="ParentHomeDetailSections" />; } }));

import ParentHome from '@/pages/parent/ParentHome';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const STATS = { averagePercentage: 82, passRate: 100, totalAssessments: 4, trend: 'stable', trendPercentage: 0, subjectStats: [], recentAssessments: [] };

describe('ParentHome', () => {
  beforeEach(() => {
    capture.stat = null;
    capture.detail = null;
    feeHook.mockReturnValue({ data: { summary: { totalInvoiced: 5000, totalPaid: 3000, balance: 2000 } }, error: null, refetch: vi.fn() });
    attendanceHook.mockReturnValue({ data: { present: 8, absent: 1, late: 1, attendanceRate: 80 }, error: null, refetch: vi.fn() });
    statsHook.mockReturnValue({ data: STATS, error: null, refetch: vi.fn() });
    unreadHook.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
    upcomingHook.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
    scaleFetch.mockReset();
    scaleFetch.mockResolvedValue(TENANT_BANDS);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ParentHome />);
    expect(container).toBeTruthy();
  });

  it('maps the nested backend summary object into the card fee shape (not the flat/undefined fields that showed KES 0)', () => {
    wrap(<ParentHome />);
    expect(capture.stat.feeSummary).toMatchObject({ totalOwed: 5000, totalPaid: 3000, balance: 2000 });
    expect(capture.detail.feeSummary).toMatchObject({ totalOwed: 5000, totalPaid: 3000, balance: 2000 });
  });

  // INV-CONTRACT-006 — the parent's letter must be the SCHOOL'S letter.
  it("letters the term average with the tenant's own bands, not a private ladder", async () => {
    wrap(<ParentHome />);
    // 82% is "B" on the tenant scale. The 12-band ladder this dashboard used to
    // carry returned "A-" for the same average, contradicting the backend-stamped
    // letter the student and the Flutter app see on the very same marks.
    await waitFor(() =>
      expect(capture.stat.academicPerformance).toMatchObject({ average: 82, grade: 'B' })
    );
    expect(capture.detail.academicPerformance).toMatchObject({ average: 82, grade: 'B' });
  });

  it('uses a school scale whose labels are not letters at all (Distinction/Merit/Pass)', async () => {
    scaleFetch.mockResolvedValue([
      { grade: 'DIST', min_score: 80, max_score: 100, points: 3, description: '' },
      { grade: 'MERIT', min_score: 60, max_score: 79, points: 2, description: '' },
      { grade: 'PASS', min_score: 40, max_score: 59, points: 1, description: '' },
      { grade: 'FAIL', min_score: 0, max_score: 39, points: 0, description: '' },
    ]);
    wrap(<ParentHome />);
    await waitFor(() => expect(capture.stat.academicPerformance.grade).toBe('DIST'));
  });

  it('shows NO letter when the school scale is unreadable — a failed read may not fabricate a band', async () => {
    scaleFetch.mockRejectedValue(new Error('403'));
    wrap(<ParentHome />);
    await waitFor(() => expect(scaleFetch).toHaveBeenCalled());
    expect(capture.stat.academicPerformance).toMatchObject({ average: 82, grade: null });
  });

  it('shows NO letter when the tenant configured no scale at all', async () => {
    scaleFetch.mockResolvedValue([]);
    wrap(<ParentHome />);
    await waitFor(() => expect(scaleFetch).toHaveBeenCalled());
    expect(capture.stat.academicPerformance.grade).toBeNull();
  });

  it('yields null academicPerformance when the student has no graded assessments (shows empty state, not 0%)', () => {
    statsHook.mockReturnValue({ data: { ...STATS, averagePercentage: 0, totalAssessments: 0 } });
    wrap(<ParentHome />);
    expect(capture.stat.academicPerformance).toBeNull();
  });

  // INV-TRUTH-001: an outage is neither a zero balance nor a fully-paid claim.
  it('marks fee status unavailable and renders an error when the fee read fails', () => {
    feeHook.mockReturnValue({ data: undefined, error: new Error('fee outage'), refetch: vi.fn() });
    const { getByTestId } = wrap(<ParentHome />);
    expect(capture.stat.feeAvailable).toBe(false);
    expect(getByTestId('errorstate')).toBeTruthy();
  });

  it('passes null instead of a zero-filled attendance record after a failed read', () => {
    attendanceHook.mockReturnValue({ data: undefined, error: new Error('attendance outage'), refetch: vi.fn() });
    const { getByTestId } = wrap(<ParentHome />);
    expect(capture.stat.attendanceSummary).toBeNull();
    expect(capture.detail.attendanceSummary).toBeNull();
    expect(getByTestId('errorstate')).toBeTruthy();
  });

  it.each([
    ['student stats', statsHook],
    ['unread messages', unreadHook],
    ['upcoming events', upcomingHook],
  ])('surfaces a %s outage before rendering dashboard facts', (_label, hook) => {
    hook.mockReturnValue({ data: undefined, error: new Error('dashboard outage'), refetch: vi.fn() });
    const { getByTestId, queryByTestId } = wrap(<ParentHome />);
    expect(getByTestId('errorstate')).toBeTruthy();
    expect(queryByTestId('ParentHomeStatCards')).toBeNull();
  });
});
