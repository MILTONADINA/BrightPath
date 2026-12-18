import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const { gradesFetch, scaleFetch } = vi.hoisted(() => ({
  gradesFetch: vi.fn(),
  scaleFetch: vi.fn(),
}));

vi.mock('@/lib/api/grades', () => ({
  fetchGradesWithRelations: (...args: unknown[]) => gradesFetch(...args),
  // The badge letters marks with the SCHOOL'S bands (INV-CONTRACT-006).
  fetchEffectiveGradeScale: (...args: unknown[]) => scaleFetch(...args),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import GradesTable from '@/components/assessments/GradesTable';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const ROW = {
  id: 'g1',
  created_at: '2026-01-01',
  score: 70,
  remarks: null,
  student_id: 's1',
  assessment_id: 'a1',
  students: { admission_number: 'A1', profiles: [{ full_name: 'Kid One' }] },
  assessments: { name: 'Midterm', total_marks: 100, courses: { name: 'Maths', code: 'M1' } },
};

const SCHOOL_BANDS = [
  { grade: 'DIST', min_score: 80, max_score: 100, points: 3, description: '' },
  { grade: 'MERIT', min_score: 60, max_score: 79, points: 2, description: '' },
  { grade: 'PASS', min_score: 40, max_score: 59, points: 1, description: '' },
  { grade: 'FAIL', min_score: 0, max_score: 39, points: 0, description: '' },
];

describe('GradesTable', () => {
  it('fetches grades with the trimmed search query and shows the empty state when none match', async () => {
    gradesFetch.mockResolvedValue([]);
    scaleFetch.mockResolvedValue(SCHOOL_BANDS);
    const { findByText } = wrap(<GradesTable searchQuery="  Kid  " />);
    expect(await findByText('No grades found')).toBeInTheDocument();
    expect(gradesFetch).toHaveBeenCalledWith('Kid');
  });

  it('shows the grades-unavailable error state when the grades fetch fails', async () => {
    gradesFetch.mockRejectedValue(new Error('500'));
    scaleFetch.mockResolvedValue(SCHOOL_BANDS);
    const { findByText, queryByText } = wrap(<GradesTable searchQuery="" />);
    expect(await findByText('Grades unavailable')).toBeInTheDocument();
    expect(queryByText('No grades found')).toBeNull();
  });

  // INV-CONTRACT-006: the badge is the school's band, or no band at all.
  it("badges a mark with the tenant's own band label", async () => {
    gradesFetch.mockResolvedValue([ROW]);
    scaleFetch.mockResolvedValue(SCHOOL_BANDS);
    const { findByText, queryByText } = wrap(<GradesTable searchQuery={undefined as any} />);
    // 70/100 is MERIT on this school's ladder; the old private ladder said "B".
    expect(await findByText('MERIT')).toBeTruthy();
    expect(queryByText('B')).toBeNull();
  });

  it('shows the percentage — never an invented letter — when no scale is available', async () => {
    gradesFetch.mockResolvedValue([ROW]);
    scaleFetch.mockRejectedValue(new Error('503'));
    const { findByText, queryByText } = wrap(<GradesTable searchQuery={undefined as any} />);
    expect(await findByText('70%')).toBeTruthy();
    expect(queryByText('B')).toBeNull();
    expect(queryByText('MERIT')).toBeNull();
  });
});
