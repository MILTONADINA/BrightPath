import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'teacher' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const getStaffId = vi.fn();
const getTeacherClassSubjects = vi.fn();
const getClassEnrollments = vi.fn();
const getAssessments = vi.fn();
const getGradesForAssessments = vi.fn();
const getTeacherAssignmentStats = vi.fn();

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: {
    getStaffId: (...a: unknown[]) => getStaffId(...a),
    getTeacherClassSubjects: (...a: unknown[]) => getTeacherClassSubjects(...a),
    getClassEnrollments: (...a: unknown[]) => getClassEnrollments(...a),
    getAssessments: (...a: unknown[]) => getAssessments(...a),
    getGradesForAssessments: (...a: unknown[]) => getGradesForAssessments(...a),
    getTeacherAssignmentStats: (...a: unknown[]) => getTeacherAssignmentStats(...a),
  },
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import TeacherAnalytics from '@/pages/teacher/TeacherAnalytics';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <TeacherAnalytics />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('TeacherAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStaffId.mockResolvedValue('staff-1');
    getTeacherClassSubjects.mockResolvedValue([
      { classId: 'c1', className: 'Grade 5A', courseId: 's1', courseName: 'Mathematics', courseCode: '' },
    ]);
    getClassEnrollments.mockResolvedValue([{ student_id: 'st1' }, { student_id: 'st2' }]);
    // A 20-mark quiz. `score` is RAW MARKS; only `percentage` is a percentage.
    getAssessments.mockResolvedValue([{ id: 'a1', max_marks: 20 }]);
    getGradesForAssessments.mockResolvedValue([
      { score: 18, percentage: 90, assessment_id: 'a1' },
      { score: 9, percentage: 45, assessment_id: 'a1' },
    ]);
    getTeacherAssignmentStats.mockResolvedValue(null);
  });

  it('INV-TRUTH-001: distinguishes an assignment-stats outage from zero workload', async () => { getTeacherAssignmentStats.mockRejectedValueOnce(new Error('offline')); wrap(); expect(await screen.findByTestId('read-error')).toBeTruthy(); expect(screen.queryByText('Total Assignments')).toBeNull(); });

  it('renders the class list once loaded', async () => {
    wrap();
    expect(await screen.findByText('Grade 5A')).toBeTruthy();
  });

  // Regression: the page divided RAW MARKS by a hardcoded 100, so 18/20 (90%)
  // was reported as 18% and counted as a fail. Average of 90 and 45 is 67.5 → 68.
  it('averages percentages against each assessment max, not a hardcoded 100', async () => {
    wrap();
    await screen.findByText('Grade 5A');
    expect(screen.getAllByText('68%').length).toBeGreaterThan(0);
    // One of the two grades is >= 50% → pass rate 50, not 0.
    expect(screen.getAllByText('50%').length).toBeGreaterThan(0);
  });

  // Regression: GET /assessments answers with the { success, data, meta } cursor
  // envelope, so `assessments.length` was undefined and the Assessments card
  // rendered NaN. It must show the real count.
  it('shows a real assessment count rather than NaN', async () => {
    wrap();
    await screen.findByText('Grade 5A');
    expect(screen.queryByText('NaN')).toBeNull();
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
  });

  // Regression: assessments were fetched tenant-wide and reused for every
  // class, so every row showed identical figures.
  it('scopes the assessment query to the class + subject being measured', async () => {
    wrap();
    await screen.findByText('Grade 5A');
    expect(getAssessments).toHaveBeenCalledWith({ classId: 'c1', subjectId: 's1' });
  });

  it('shows the empty state when the teacher has no classes', async () => {
    getTeacherClassSubjects.mockResolvedValue([]);
    wrap();
    expect(await screen.findByText(/No classes assigned/)).toBeTruthy();
  });
});
