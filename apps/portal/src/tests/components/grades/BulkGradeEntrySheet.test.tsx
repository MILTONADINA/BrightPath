import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const bulkMutateAsync = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/hooks/useBulkOperations', () => ({
  useBulkUpdateGrades: () => ({ mutateAsync: bulkMutateAsync, isPending: false }),
}));

// Stable references (mirror react-query's memoized `data`). Defining these
// once and returning the SAME reference on every hook call prevents the
// component's `useEffect(..., [enrollments, existingGrades])` from firing on
// every render (which would cause setState -> re-render -> infinite loop).
const stableHookData = vi.hoisted(() => ({
  enrollments: [
    {
      student_id: 'stu-1',
      students: {
        profiles: { full_name: 'Alice Mwangi' },
        admission_number: 'STU001',
      },
    },
  ],
  existingGrades: [] as unknown[],
  assessments: [] as unknown[],
}));

const effectiveScale = vi.hoisted(() => [
  {
    grade: 'DISTINCTION',
    min_score: 80,
    max_score: 100,
    points: 4,
    description: '',
    is_active: true,
  },
  {
    grade: 'MERIT',
    min_score: 60,
    max_score: 79,
    points: 3,
    description: '',
    is_active: true,
  },
  {
    grade: 'PASS',
    min_score: 0,
    max_score: 59,
    points: 2,
    description: '',
    is_active: true,
  },
]);

vi.mock('@/lib/api/grades', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/grades')>()),
  fetchEffectiveGradeScale: vi.fn().mockResolvedValue(effectiveScale),
}));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({
    data: stableHookData.enrollments,
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useGrades', () => ({
  useAssessmentGrades: () => ({ data: stableHookData.existingGrades, isLoading: false }),
  useAssessments: () => ({ data: stableHookData.assessments, isLoading: false }),
  useDeleteAssessment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateAssessmentStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

import { BulkGradeEntrySheet } from '@/components/grades/BulkGradeEntrySheet';

const mockAssessment = {
  id: 'assess-1',
  name: 'Math Test',
  class_id: 'class-1',
  course_id: 'course-1',
  term_id: 'term-1',
  total_marks: 100,
  passing_marks: 50,
  assessment_type: 'exam',
  date: '2025-01-15',
  status: 'draft' as const,
  workflow_status: 'draft',
};

const subjectlessAssessment = { ...mockAssessment, course_id: null };

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BulkGradeEntrySheet', () => {
  it('renders the card', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Grade Entry Spreadsheet title', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('Grade Entry Spreadsheet')).toBeTruthy();
  });

  it('shows assessment name in description', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText(/Math Test/)).toBeTruthy();
  });

  it('shows total marks in description', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText(/Total Marks: 100/)).toBeTruthy();
  });

  it('renders Save All button', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('Save All')).toBeTruthy();
  });

  it('Save All button is disabled initially (no changes)', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    const btn = screen.getByText('Save All').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('renders table with student rows from enrollment', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
  });

  it('renders student admission number', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('STU001')).toBeTruthy();
  });

  it('renders column headers', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('Student Name')).toBeTruthy();
    expect(screen.getByText('Score')).toBeTruthy();
    expect(screen.getByText('Grade')).toBeTruthy();
    expect(screen.getByText('Remarks')).toBeTruthy();
  });

  it('renders scroll area', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByTestId('scroll-area')).toBeTruthy();
  });

  it('renders card header and content', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
    expect(screen.getByTestId('card-content')).toBeTruthy();
  });

  it('shows Empty badge for student with no score', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('Empty')).toBeTruthy();
  });

  it('shows row index number', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText('1')).toBeTruthy();
  });

  it('shows passing marks in description when present', () => {
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect(screen.getByText(/Pass: 50/)).toBeTruthy();
  });

  it('preserves an in-progress edit when existingGrades is refetched in the background', () => {
    // Start with no server grades so the row is empty.
    stableHookData.existingGrades = [];
    const { rerender } = wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);

    // User types a score (unsaved, changed === true).
    const input = screen.getByTestId('input-number') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '77' } });
    expect((screen.getByTestId('input-number') as HTMLInputElement).value).toBe('77');
    expect(screen.getByText('1 unsaved')).toBeTruthy();

    // Simulate a background refetch returning a DIFFERENT, new-reference array
    // (e.g. a stale server value for the same student). This must NOT clobber
    // the user's unsaved 77.
    stableHookData.existingGrades = [
      { id: 'g-1', student_id: 'stu-1', score: 12, grade: 'E', remarks: 'stale' },
    ];
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BulkGradeEntrySheet assessment={mockAssessment as any} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // The edited score survives the refetch; the server value did not win.
    expect((screen.getByTestId('input-number') as HTMLInputElement).value).toBe('77');
    expect(screen.getByText('1 unsaved')).toBeTruthy();

    stableHookData.existingGrades = [];
  });

  it('refreshes an untouched row from newly-arrived server data', () => {
    // No server grades yet, user makes no edits.
    stableHookData.existingGrades = [];
    const { rerender } = wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);
    expect((screen.getByTestId('input-number') as HTMLInputElement).value).toBe('');

    // Server data arrives for the untouched row -> it should be reflected.
    stableHookData.existingGrades = [
      { id: 'g-1', student_id: 'stu-1', score: 88, grade: 'B', remarks: 'good' },
    ];
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BulkGradeEntrySheet assessment={mockAssessment as any} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect((screen.getByTestId('input-number') as HTMLInputElement).value).toBe('88');

    stableHookData.existingGrades = [];
  });

  it('disables Save All and shows a warning when the assessment has no subject', () => {
    wrap(<BulkGradeEntrySheet assessment={subjectlessAssessment as any} />);
    expect(screen.getByText('No subject linked')).toBeTruthy();
    const btn = screen.getByText('Save All').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('never POSTs an empty subject_id for a subject-less assessment', () => {
    // The Save All button is disabled (asserted above), so a save can never be
    // triggered — guaranteeing the empty-string subject_id that would 400 the
    // whole batch is never sent to the backend.
    bulkMutateAsync.mockClear();
    wrap(<BulkGradeEntrySheet assessment={subjectlessAssessment as any} />);
    const input = screen.getByTestId('input-number') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '55' } });
    const btn = screen.getByText('Save All').closest('button') as HTMLButtonElement;
    fireEvent.click(btn);
    expect(bulkMutateAsync).not.toHaveBeenCalled();
  });

  it('POSTs marks with max_marks defaulting to 100 when total_marks is null', async () => {
    bulkMutateAsync.mockClear();
    const noTotal = { ...mockAssessment, total_marks: null };
    wrap(<BulkGradeEntrySheet assessment={noTotal as any} />);

    const input = screen.getByTestId('input-number') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '40' } });
    const btn = screen.getByText('Save All').closest('button') as HTMLButtonElement;
    fireEvent.click(btn);

    await waitFor(() => expect(bulkMutateAsync).toHaveBeenCalled());
    const payload = bulkMutateAsync.mock.calls[0][0] as {
      grades: Array<{ subject_id: string; max_marks: number; marks_obtained: number }>;
    };
    expect(payload.grades[0].max_marks).toBe(100);
    expect(payload.grades[0].subject_id).toBe('course-1');
    expect(payload.grades[0].marks_obtained).toBe(40);
  });

  it('stamps the letter from the tenant effective scale, not a private A-F ladder', async () => {
    bulkMutateAsync.mockClear();
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as any} />);

    await screen.findByText('Alice Mwangi');
    fireEvent.change(screen.getByTestId('input-number'), {
      target: { value: '77' },
    });
    expect(screen.getByText('MERIT')).toBeTruthy();

    fireEvent.click(screen.getByText('Save All').closest('button')!);
    await waitFor(() => expect(bulkMutateAsync).toHaveBeenCalled());
    expect(bulkMutateAsync.mock.calls[0][0].grades[0].letter_grade).toBe(
      'MERIT',
    );
  });

  it('sends the base_version it read for a grade that already exists (BP-GRADE-DRAFT-001)', async () => {
    const READ_AT = '2026-11-09T10:00:00.000Z';
    bulkMutateAsync.mockClear();
    stableHookData.existingGrades = [
      { id: 'g-1', student_id: 'stu-1', score: 40, grade: 'PASS', remarks: '', updated_at: READ_AT },
    ];
    try {
      wrap(<BulkGradeEntrySheet assessment={mockAssessment as never} />);

      await screen.findByText('Alice Mwangi');
      fireEvent.change(screen.getByTestId('input-number'), { target: { value: '45' } });
      fireEvent.click(screen.getByText('Save All').closest('button')!);

      await waitFor(() => expect(bulkMutateAsync).toHaveBeenCalledTimes(1));
      expect(bulkMutateAsync.mock.calls[0][0].grades[0]).toMatchObject({
        student_id: 'stu-1',
        marks_obtained: 45,
        base_version: READ_AT,
      });
    } finally {
      stableHookData.existingGrades = [];
    }
  });

  it('a stale refusal keeps nothing unsaved and does not resend the stale edit', async () => {
    bulkMutateAsync.mockClear();
    bulkMutateAsync.mockRejectedValueOnce(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: {} as never,
        data: { code: 'GRADE.STALE_BASE_VERSION' },
      } as never),
    );
    wrap(<BulkGradeEntrySheet assessment={mockAssessment as never} />);

    await screen.findByText('Alice Mwangi');
    fireEvent.change(screen.getByTestId('input-number'), { target: { value: '45' } });
    expect(screen.getByText('1 unsaved')).toBeTruthy();

    fireEvent.click(screen.getByText('Save All').closest('button')!);

    await waitFor(() => expect(screen.queryByText('1 unsaved')).toBeNull());
    expect(bulkMutateAsync).toHaveBeenCalledTimes(1);
  });
});
