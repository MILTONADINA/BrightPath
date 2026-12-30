import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/pages/exam/CompletenessFilters', () => ({
  CompletenessFilters: (props: any) => <div data-testid="CompletenessFilters">{props.children || 'CompletenessFilters'}</div>
}));

vi.mock('@/pages/exam/CompletenessTable', () => ({
  CompletenessTable: (props: any) => <div data-testid="CompletenessTable">{props.children || 'CompletenessTable'}</div>
}));

const exams = vi.hoisted(() => ({
  terms: vi.fn(),
  classes: vi.fn(),
  subjects: vi.fn(),
  completeness: vi.fn(),
  missing: vi.fn(),
}));
vi.mock('@/lib/api/exams', () => ({
  fetchTermsForCompleteness: exams.terms,
  fetchClassesForCompleteness: exams.classes,
  fetchSubjectsForCompleteness: exams.subjects,
  fetchGradeCompletenessData: exams.completeness,
  fetchMissingGrades: exams.missing,
}));

import CompletenessCheck from '@/pages/exam/CompletenessCheck';
import type { AssessmentCompletion } from '@/lib/api/exams';

const row = (over: Partial<AssessmentCompletion>): AssessmentCompletion => ({
  assessment_id: 'as1', assessment_name: 'CAT 1', assessment_type: 'test',
  class_section_id: 'c1', class_name: '1A', subject_id: 'sub1', subject_name: 'Maths',
  total_students: 10, graded_students: 10, completion_rate: 100, is_complete: true,
  ...over,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CompletenessCheck', () => {
  it('reads completeness for the current term and summarises total, complete, incomplete and average completion', async () => {
    exams.terms.mockResolvedValue([{ id: 'term-old', is_current: false }, { id: 'term-2', is_current: true }]);
    exams.classes.mockResolvedValue([]);
    exams.subjects.mockResolvedValue([]);
    exams.completeness.mockResolvedValue([
      row({}),
      row({ assessment_id: 'as2', graded_students: 5, completion_rate: 50, is_complete: false }),
    ]);
    const { findByText, getAllByTestId } = wrap(<CompletenessCheck />);
    expect(await findByText('75%')).toBeTruthy();
    expect(exams.terms).toHaveBeenCalledWith('t1');
    expect(exams.completeness).toHaveBeenCalledWith('t1', 'term-2');
    const tiles = getAllByTestId('card').map((c) => c.textContent);
    expect(tiles).toEqual(['Total Combinations2', 'Complete1', 'Incomplete1', 'Average Completion75%']);
  });
});
