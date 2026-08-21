import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Captured props from the (stubbed) child card components + controllable hooks.
const { capture, statsHook, feeHook } = vi.hoisted(() => ({
  capture: { stat: null as any, detail: null as any },
  statsHook: vi.fn(),
  feeHook: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

// One linked child so a child is auto-selected and the cards render.
vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({ data: [{ id: 'c1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Kid One' }, enrollments: [{ classes: { name: 'Grade 1' } }] }], isLoading: false }),
  useStudentFeeSummaryDashboard: () => feeHook(),
}));

// Keep calculateGrade real (used by the mapping); only stub the query hook.
vi.mock('@/hooks/useStudentStats', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  return { ...mod, useStudentStats: () => statsHook() };
});

vi.mock('@/hooks/useCommunication', () => ({ useUnreadMessages: () => ({ data: [] }) }));
vi.mock('@/hooks/useCalendarEvents', () => ({ useStudentUpcomingEvents: () => ({ data: [] }) }));
vi.mock('@/hooks/useAttendanceStats', () => ({ useStudentAttendanceStats: () => ({ data: { present: 0, absent: 0, late: 0, attendanceRate: 0 } }) }));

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
    feeHook.mockReturnValue({ data: { summary: { totalInvoiced: 5000, totalPaid: 3000, balance: 2000 } } });
    statsHook.mockReturnValue({ data: STATS });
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

  it('maps grade stats averagePercentage into academicPerformance with a derived letter grade', () => {
    wrap(<ParentHome />);
    expect(capture.stat.academicPerformance).toMatchObject({ average: 82, grade: 'A-' });
  });

  it('yields null academicPerformance when the student has no graded assessments (shows empty state, not 0%)', () => {
    statsHook.mockReturnValue({ data: { ...STATS, averagePercentage: 0, totalAssessments: 0 } });
    wrap(<ParentHome />);
    expect(capture.stat.academicPerformance).toBeNull();
  });

  it('falls back to zeroed fee summary when the backend returns no data', () => {
    feeHook.mockReturnValue({ data: undefined });
    wrap(<ParentHome />);
    expect(capture.stat.feeSummary).toMatchObject({ totalOwed: 0, totalPaid: 0, balance: 0 });
  });
});
