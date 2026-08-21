import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  childrenData: [] as unknown[],
  fetchStudentGrades: vi.fn().mockResolvedValue([]),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({ data: h.childrenData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/grades', () => ({
  fetchStudentGrades: (...a: unknown[]) => h.fetchStudentGrades(...a),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import ChildGrades from '@/pages/parent/ChildGrades';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('ChildGrades', () => {
  it('prompts for a child when the parent has none selected', () => {
    h.childrenData = [];
    const { getByText } = wrap(<ChildGrades />);
    expect(getByText(/No children/i)).toBeTruthy();
  });

  it('fetches grades for the selected child across all terms (no termId)', async () => {
    h.fetchStudentGrades.mockClear();
    // A single child auto-selects, which should fire the grades query.
    h.childrenData = [
      { id: 'stu-1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Kid One' }, enrollments: [] },
    ];
    wrap(<ChildGrades />);
    await waitFor(() => expect(h.fetchStudentGrades).toHaveBeenCalledWith('stu-1'));
  });

  // Regression: the page read `grade.grade` — a field on no version of the
  // grades table — so the `||` never short-circuited and EVERY mark got a
  // letter from a local 12-band ladder no school configured. 85% stored as 'B'
  // was shown to the parent as 'A-', contradicting the child's own page.
  it("shows the school's stored letter_grade, never a locally invented one", async () => {
    h.childrenData = [
      { id: 'stu-1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Kid One' }, enrollments: [] },
    ];
    h.fetchStudentGrades.mockResolvedValue([
      {
        id: 'g1',
        subject_id: 'sub1',
        marks_obtained: 85,
        max_marks: 100,
        letter_grade: 'B',
        subjects: { id: 'sub1', name: 'Mathematics' },
        assessments: { name: 'Midterm', type: 'exam', max_marks: 100, is_published: true, terms: { name: 'Term 1' } },
      },
    ]);
    const { findByText, queryByText } = wrap(<ChildGrades />);
    expect(await findByText('B (85%)')).toBeTruthy();
    expect(queryByText('A- (85%)')).toBeNull();
  });

  // A parent cannot read the tenant grading scale, so with no stored letter the
  // page must show the percentage alone rather than fabricate a band.
  it('renders the percentage alone when the backend stamped no letter', async () => {
    h.childrenData = [
      { id: 'stu-1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Kid One' }, enrollments: [] },
    ];
    h.fetchStudentGrades.mockResolvedValue([
      {
        id: 'g1',
        subject_id: 'sub1',
        marks_obtained: 85,
        max_marks: 100,
        letter_grade: null,
        subjects: { id: 'sub1', name: 'Mathematics' },
        assessments: { name: 'Midterm', type: 'exam', max_marks: 100, is_published: true, terms: { name: 'Term 1' } },
      },
    ]);
    const { findAllByText, queryByText } = wrap(<ChildGrades />);
    // The badge shows the bare percentage; the average card shows it too, so
    // assert on the set rather than a unique node.
    expect((await findAllByText('85%')).length).toBeGreaterThan(0);
    expect(queryByText(/A-/)).toBeNull();
    expect(queryByText(/^B \(85%\)$/)).toBeNull();
  });
});
