/**
 * INV-CONTRACT-006 — a letter shown to a parent must be the SCHOOL'S letter.
 *
 * ParentGrades lettered both the subject averages (GradesSummary.helpers
 * calculateLetterGrade) and the Overall Grade card through a private 12-band
 * ladder — "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E" —
 * that matches no backend definition and no tenant's
 * grading_systems.grade_ranges. The server stamps stored letters from the
 * tenant's own bands, so a school on a Distinction/Merit/Pass ladder saw
 * "B" on this page for marks every other surface labels "MERIT".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { scaleFetch, gradesFetch } = vi.hoisted(() => ({
  scaleFetch: vi.fn(),
  gradesFetch: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test Parent' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({
    data: [{ id: 'c1', profiles: { id: 'p1', full_name: 'Kid One' } }],
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({ usePerformanceTrends: () => ({ data: undefined }) }));
vi.mock('@/hooks/useNotifications', () => ({ useSendReportCardEmail: () => ({ mutateAsync: vi.fn(), isPending: false }) }));
vi.mock('@/pages/parent/useReportCardGenerator', () => ({ useReportCardGenerator: () => ({ generateReportCard: vi.fn() }) }));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {
    getTerms: vi.fn().mockResolvedValue([{ id: 'term1', name: 'Term 1', is_current: true }]),
    getStudentGrades: (...args: unknown[]) => gradesFetch(...args),
  },
}));

// The school's own bands, as GET /grading/scale/effective returns them.
vi.mock('@/lib/api/grades', () => ({
  fetchEffectiveGradeScale: (...args: unknown[]) => scaleFetch(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div> }));
vi.mock('@/components/ui/progress', () => ({ Progress: (props: any) => <div data-testid="progress" {...props} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title }: any) => <div data-testid="pageheader">{title}</div> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loadingspinner" /> }));
vi.mock('@/components/analytics/TrendChart', () => ({ TrendChart: () => <div data-testid="trendchart" /> }));
vi.mock('@/components/parent/ReportCardEmailDialog', () => ({ ReportCardEmailDialog: (props: any) => <div data-testid="ReportCardEmailDialog">{props.children}</div> }));

import ParentGrades from '@/pages/parent/ParentGrades';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

// One subject, 70/100 — "MERIT" on this school's ladder, "B" on the private one.
const GRADES = [
  {
    id: 'g1',
    marks_obtained: 70,
    grade: 'MERIT',
    remarks: null,
    assessments: { id: 'a1', name: 'Midterm', type: 'exam', max_marks: 100, due_date: null, is_published: true },
    subjects: { name: 'Mathematics', code: 'MATH101' },
  },
];

const SCHOOL_BANDS = [
  { grade: 'DIST', min_score: 80, max_score: 100, points: 3, description: '' },
  { grade: 'MERIT', min_score: 60, max_score: 79, points: 2, description: '' },
  { grade: 'PASS', min_score: 40, max_score: 59, points: 1, description: '' },
  { grade: 'FAIL', min_score: 0, max_score: 39, points: 0, description: '' },
];

describe('ParentGrades letters marks with the school\'s own bands', () => {
  beforeEach(() => {
    scaleFetch.mockReset();
    gradesFetch.mockReset();
    gradesFetch.mockResolvedValue(GRADES);
    scaleFetch.mockResolvedValue(SCHOOL_BANDS);
  });

  it("shows the tenant's band label for the overall grade and the subject average", async () => {
    const { findAllByText, queryByText } = wrap(<ParentGrades />);
    // Overall Grade card + the subject badge both read MERIT.
    expect((await findAllByText('MERIT')).length).toBeGreaterThan(0);
    // The private ladder's label for 70% must appear nowhere.
    expect(queryByText('B')).toBeNull();
  });

  it('shows no letter at all when the school scale cannot be read', async () => {
    scaleFetch.mockRejectedValue(new Error('503'));
    const { findByText, queryByText } = wrap(<ParentGrades />);
    expect(await findByText(/no school grading scale/i)).toBeTruthy();
    expect(queryByText('B')).toBeNull();
    expect(queryByText('MERIT')).toBeNull();
    // The measured average is still reported — only the band is withheld.
    await waitFor(() => expect(queryByText('70.0%')).toBeTruthy());
  });

  it('shows no letter when the tenant configured no scale', async () => {
    scaleFetch.mockResolvedValue([]);
    const { findByText, queryByText } = wrap(<ParentGrades />);
    expect(await findByText(/no school grading scale/i)).toBeTruthy();
    expect(queryByText('B')).toBeNull();
  });
});
