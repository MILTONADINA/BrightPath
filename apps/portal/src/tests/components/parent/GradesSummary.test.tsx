import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...p }: any) => <div data-testid="progress" data-value={value} {...p} />,
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return { ...actual };
});

import { GradesSummary } from '@/components/parent/GradesSummary';
import {
  letterFromScale,
  computeSubjectPerformance,
  type SubjectPerformance,
} from '@/components/parent/GradesSummary.helpers';
import * as gradesSummaryHelpers from '@/components/parent/GradesSummary.helpers';

// The school's own bands (GET /grading/scale/effective) — the ladder the server
// stamps stored letters with. Deliberately NOT the A/A-/B+ ladder this helper
// used to hardcode.
const BANDS = [
  { grade: 'DIST', min_score: 80, max_score: 100, points: 3, description: '' },
  { grade: 'MERIT', min_score: 60, max_score: 79, points: 2, description: '' },
  { grade: 'PASS', min_score: 40, max_score: 59, points: 1, description: '' },
  { grade: 'FAIL', min_score: 0, max_score: 39, points: 0, description: '' },
];

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const mockSubjectPerformance: SubjectPerformance[] = [
  {
    subjectName: 'Mathematics',
    subjectCode: 'MATH101',
    average: 75.5,
    grade: 'B+',
    assessments: [
      {
        id: 'g1',
        marks_obtained: 80,
        letter_grade: 'A',
        remarks: 'Well done',
        assessments: { id: 'a1', name: 'Quiz 1', type: 'quiz', max_marks: 100, due_date: '2024-03-15', is_published: true },
        subjects: { name: 'Mathematics', code: 'MATH101' },
      },
    ],
  },
  {
    subjectName: 'Science',
    subjectCode: 'SCI101',
    average: 42,
    grade: 'D',
    assessments: [
      {
        id: 'g2',
        marks_obtained: 42,
        letter_grade: 'D',
        remarks: null,
        assessments: { id: 'a2', name: 'Midterm', type: 'exam', max_marks: 100, due_date: null, is_published: false },
        subjects: { name: 'Science', code: 'SCI101' },
      },
    ],
  },
];

describe('subject-average letters (INV-CONTRACT-006)', () => {
  it("uses the SCHOOL'S bands, not a ladder this file invented", () => {
    expect(letterFromScale(92, BANDS)).toBe('DIST');
    expect(letterFromScale(82, BANDS)).toBe('DIST');
    expect(letterFromScale(62, BANDS)).toBe('MERIT');
    expect(letterFromScale(40, BANDS)).toBe('PASS');
    expect(letterFromScale(30, BANDS)).toBe('FAIL');
  });

  it('returns no letter when the tenant has no scale (or the read failed)', () => {
    expect(letterFromScale(82, [])).toBeNull();
    expect(letterFromScale(82, undefined)).toBeNull();
  });

  it('exports no hardcoded ladder', () => {
    expect(
      (gradesSummaryHelpers as Record<string, unknown>).calculateLetterGrade
    ).toBeUndefined();
  });
});

describe('computeSubjectPerformance', () => {
  it('returns empty array for undefined', () => {
    expect(computeSubjectPerformance(undefined)).toEqual([]);
  });

  it('groups grades by subject', () => {
    const grades: any[] = [
      { id: 'g1', marks_obtained: 80, letter_grade: 'A', remarks: null, assessments: { id: 'a1', name: 'Q1', type: 'quiz', max_marks: 100, due_date: null, is_published: true }, subjects: { name: 'Math', code: 'M1' } },
      { id: 'g2', marks_obtained: 60, letter_grade: 'C', remarks: null, assessments: { id: 'a2', name: 'Q2', type: 'quiz', max_marks: 100, due_date: null, is_published: true }, subjects: { name: 'Math', code: 'M1' } },
    ];
    const result = computeSubjectPerformance(grades, BANDS);
    expect(result.length).toBe(1);
    expect(result[0].subjectName).toBe('Math');
    expect(result[0].average).toBe(70);
    // 70% is MERIT on this school's ladder; the old private ladder said "B".
    expect(result[0].grade).toBe('MERIT');
  });

  it('leaves the subject average unlettered when no school scale is available', () => {
    const grades: any[] = [
      { id: 'g1', marks_obtained: 80, letter_grade: 'A', remarks: null, assessments: { id: 'a1', name: 'Q1', type: 'quiz', max_marks: 100, due_date: null, is_published: true }, subjects: { name: 'Math', code: 'M1' } },
    ];
    expect(computeSubjectPerformance(grades)[0].grade).toBeNull();
  });

  it('handles grades with no subject', () => {
    const grades: any[] = [
      { id: 'g1', marks_obtained: 50, letter_grade: 'C', remarks: null, assessments: { id: 'a1', name: 'Q1', type: 'quiz', max_marks: 100, due_date: null, is_published: false }, subjects: null },
    ];
    const result = computeSubjectPerformance(grades);
    expect(result[0].subjectName).toBe('Unknown Subject');
  });
});

describe('GradesSummary', () => {
  it('renders empty state when no subjects', () => {
    render(wrap(<GradesSummary subjectPerformance={[]} />));
    expect(screen.getByText('No grades available')).toBeTruthy();
  });

  it('shows current term message when isCurrent=true', () => {
    render(wrap(<GradesSummary subjectPerformance={[]} isCurrent={true} />));
    expect(screen.getByText(/Grades for this term have not been released yet/i)).toBeTruthy();
  });

  it('shows past term message when isCurrent=false', () => {
    render(wrap(<GradesSummary subjectPerformance={[]} isCurrent={false} />));
    expect(screen.getByText(/No grades were released for this term/i)).toBeTruthy();
  });

  it('renders subject cards for each subject', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText(/Mathematics/)).toBeTruthy();
    expect(screen.getByText(/Science/)).toBeTruthy();
  });

  it('shows subject codes', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText(/MATH101/)).toBeTruthy();
  });

  it('shows average percentage', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText(/75\.5%/)).toBeTruthy();
  });

  it('shows grade letter badges', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('shows assessment names', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText('Quiz 1')).toBeTruthy();
    expect(screen.getByText('Midterm')).toBeTruthy();
  });

  it('shows Pass for passing grades', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText('Pass')).toBeTruthy();
  });

  it('shows Fail for failing grades', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText('Fail')).toBeTruthy();
  });

  it('shows Published badge for published assessments', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText('Published')).toBeTruthy();
  });

  it('shows remarks when provided', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    expect(screen.getByText(/Well done/)).toBeTruthy();
  });

  it('renders progress bars', () => {
    render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
    const progress = screen.getAllByTestId('progress');
    expect(progress.length).toBe(2);
  });
});

it('renders the stored backend letter_grade beside the assessment mark', () => {
  render(wrap(<GradesSummary subjectPerformance={mockSubjectPerformance} />));
  expect(screen.getByText('80.0% • A')).toBeTruthy();
});
