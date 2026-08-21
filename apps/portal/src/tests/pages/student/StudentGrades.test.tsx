import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Student', currency: 'KES' }, roles: [{ role: 'student' }], hasRole: () => false, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudentPortal', () => ({
  useStudentProfile: () => ({ data: { id: 'stu1', user_id: 'u1' }, isLoading: false }),
  useStudentGrades: () => ({
    data: [
      {
        id: 'g1',
        marks_obtained: 80,
        letter_grade: 'A',
        remarks: 'Well done',
        assessments: { id: 'as1', name: 'Mid Term', type: 'exam', max_marks: 100, due_date: '2025-03-01', subjects: { id: 's1', name: 'Mathematics', code: 'MATH101' }, terms: { name: 'Term 1' } },
      }
    ],
    isLoading: false
  }),
  useStudentTerms: () => ({ data: [{ id: 't1', name: 'Term 1', is_current: true }], isLoading: false }),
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
  calculateGrade: (pct: number) => (pct >= 50 ? 'C-' : 'E'),
}));

import StudentGrades from '@/pages/student/StudentGrades';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentGrades', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StudentGrades />);
    expect(container).toBeTruthy();
  });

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
});
