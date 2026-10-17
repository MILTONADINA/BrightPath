import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Student', currency: 'KES' }, roles: [{ role: 'student' }], hasRole: () => false, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const hoisted = vi.hoisted(() => ({
  profileResult: {
    data: { id: 'stu1', user_id: 'u1' },
    isLoading: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  termsResult: {
    data: [{ id: 't1', name: 'Term 1', is_current: true }],
    isLoading: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  gradesResult: {
    data: [
      {
        id: 'g1',
        marks_obtained: 80,
        letter_grade: 'A',
        remarks: 'Well done',
        assessments: { id: 'as1', name: 'Mid Term', type: 'exam', max_marks: 100, due_date: '2025-03-01', subjects: { id: 's1', name: 'Mathematics', code: 'MATH101' }, terms: { name: 'Term 1' } },
      },
    ],
    isLoading: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  fetchEffectiveGradeScale: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/hooks/useStudentPortal', () => ({
  useStudentProfile: () => hoisted.profileResult,
  useStudentGrades: () => hoisted.gradesResult,
  useStudentTerms: () => hoisted.termsResult,
}));

vi.mock('@/lib/api/grades', () => ({
  fetchEffectiveGradeScale: () => hoisted.fetchEffectiveGradeScale(),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: () => <div data-testid="error-state">error-state</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="page-header"><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/pages/student/GradesSummaryCards', () => ({
  GradesSummaryCards: ({ overallStats, subjectCount }: any) => (
    <div data-testid="grades-summary-cards">GradesSummaryCards-{subjectCount}</div>
  )
}));

vi.mock('@/pages/student/gradeUtils', () => ({
  computeSubjectPerformance: (grades: any[]) => grades.length > 0 ? [{
    subjectId: 's1',
    subjectName: 'Mathematics',
    subjectCode: 'MATH101',
    grades: grades,
    average: 80,
    letterGrade: 'A',
  }] : [],
  computeOverallStats: (subjects: any[], totalGrades: number) => ({ average: 80, grade: 'A', totalGrades }),
  letterFromScale: () => null,
}));

import StudentGrades from '@/pages/student/StudentGrades';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const resetGrades = () => {
  hoisted.profileResult.error = null;
  hoisted.termsResult.error = null;
  hoisted.gradesResult.error = null;
  hoisted.gradesResult.isLoading = false;
};

describe('StudentGrades', () => {
  beforeEach(resetGrades);

  it('renders page header', () => {
    const { getByTestId } = wrap(<StudentGrades />);
    expect(getByTestId('page-header')).toBeTruthy();
  });

  it('renders My Grades title', () => {
    const { getByText } = wrap(<StudentGrades />);
    expect(getByText(/My Grades/)).toBeTruthy();
  });

  it('renders grades summary cards', () => {
    const { getByTestId } = wrap(<StudentGrades />);
    expect(getByTestId('grades-summary-cards')).toBeTruthy();
  });

  it('renders term selector', () => {
    const { getByTestId } = wrap(<StudentGrades />);
    expect(getByTestId('select')).toBeTruthy();
  });

  it('renders subject name', () => {
    const { getByText } = wrap(<StudentGrades />);
    expect(getByText(/Mathematics/)).toBeTruthy();
  });

  it('renders the stored per-assessment letter grade badge', () => {
    const { getByText } = wrap(<StudentGrades />);
    // Badge shows the backend `letter_grade` ("A"), not a blank — with its %.
    expect(getByText(/A \(80%\)/)).toBeTruthy();
  });

  // Regression: a failed grades fetch was indistinguishable from "no grades
  // yet" — the page printed "Overall Average 0%" and a zeroed bar, a
  // fabricated figure the student could not tell from a real one.
  it('shows an error state instead of a fabricated 0% when the fetch fails', () => {
    hoisted.gradesResult.error = new Error('boom');
    const { getByTestId, queryByTestId } = wrap(<StudentGrades />);
    expect(getByTestId('error-state')).toBeTruthy();
    expect(queryByTestId('grades-summary-cards')).toBeNull();
  });

  it('shows an error state instead of treating a failed profile read as not found', () => {
    hoisted.profileResult.error = new Error('profile unavailable');
    const { getByTestId, queryByTestId } = wrap(<StudentGrades />);
    expect(getByTestId('error-state')).toBeTruthy();
    expect(queryByTestId('grades-summary-cards')).toBeNull();
  });

  it('shows an error state instead of an empty term selector when terms fail', () => {
    hoisted.termsResult.error = new Error('terms unavailable');
    const { getByTestId, queryByTestId } = wrap(<StudentGrades />);
    expect(getByTestId('error-state')).toBeTruthy();
    expect(queryByTestId('select')).toBeNull();
  });

  // Regression: with no stored letter the badge fell back to a private 12-band
  // ladder no school configured, contradicting the subject average beside it.
  it('renders the percentage alone when neither a stored nor a tenant letter exists', () => {
    hoisted.gradesResult.data = [
      {
        id: 'g2',
        marks_obtained: 80,
        letter_grade: null,
        remarks: '',
        assessments: { id: 'as1', name: 'Mid Term', type: 'exam', max_marks: 100, due_date: '2025-03-01', subjects: { id: 's1', name: 'Mathematics', code: 'MATH101' }, terms: { name: 'Term 1' } },
      },
    ] as never;
    const { getByText, queryByText } = wrap(<StudentGrades />);
    expect(getByText('80%')).toBeTruthy();
    expect(queryByText(/C- \(80%\)/)).toBeNull();
    hoisted.gradesResult.data = [
      {
        id: 'g1',
        marks_obtained: 80,
        letter_grade: 'A',
        remarks: 'Well done',
        assessments: { id: 'as1', name: 'Mid Term', type: 'exam', max_marks: 100, due_date: '2025-03-01', subjects: { id: 's1', name: 'Mathematics', code: 'MATH101' }, terms: { name: 'Term 1' } },
      },
    ] as never;
  });
});
