import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  fetchDepartment: vi.fn(),
  fetchMeans: vi.fn(),
  fetchCoverage: vi.fn(),
  fetchCourses: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'hod-1', tenant_id: 't1' } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/hod', () => ({
  fetchDepartmentForHOD: h.fetchDepartment,
  fetchDepartmentMeanScores: h.fetchMeans,
  fetchDepartmentAssessmentCoverage: h.fetchCoverage,
  fetchDepartmentCoursesList: h.fetchCourses,
}));

import { DepartmentAnalytics } from '@/components/department-head/DepartmentAnalytics';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter><DepartmentAnalytics /></MemoryRouter>
    </QueryClientProvider>,
  );
};

const expectNoMetric = (label: string) => expect(screen.queryByText(label)).not.toBeInTheDocument();

describe('DepartmentAnalytics', () => {
  beforeEach(() => {
    h.fetchDepartment.mockReset();
    h.fetchMeans.mockReset();
    h.fetchCoverage.mockReset();
    h.fetchCourses.mockReset();
  });

  it('says no department is assigned from the real read, without requesting coverage or courses', async () => {
    h.fetchDepartment.mockResolvedValue(null);
    wrap();
    expect(await screen.findByText('No department assigned.')).toBeInTheDocument();
    expect(h.fetchDepartment).toHaveBeenCalledTimes(1);
    expect(h.fetchMeans).not.toHaveBeenCalled();
    expect(h.fetchCoverage).not.toHaveBeenCalled();
    expect(h.fetchCourses).not.toHaveBeenCalled();
  });

  it('shows real coverage and course count but no mean score, even when a mean producer would answer', async () => {
    h.fetchDepartment.mockResolvedValue({ id: 'dept-9', name: 'Sciences' });
    h.fetchMeans.mockResolvedValue([
      { subject_code: 'BIO', mean_value: '62.5', term_name: 'Term 1' },
      { subject_code: 'CHEM', mean_value: '47.5', term_name: 'Term 1' },
    ]);
    h.fetchCoverage.mockResolvedValue([
      { subject_code: 'BIO', planned_assessments: 4, completed_assessments: 3, coverage_percentage: '75', term_name: 'Term 1' },
      { subject_code: 'CHEM', planned_assessments: 4, completed_assessments: 2, coverage_percentage: '50', term_name: 'Term 1' },
    ]);
    h.fetchCourses.mockResolvedValue([{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }]);
    wrap();
    expect(await screen.findByRole('heading', { name: 'Sciences Department' })).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: 'Assessment coverage by subject' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('region', { name: 'Courses' })).toHaveTextContent('3'));
    expect(h.fetchCoverage).toHaveBeenCalledWith('dept-9');
    expect(h.fetchCourses).toHaveBeenCalledWith('dept-9');
    expect(screen.queryByText('55.0%')).not.toBeInTheDocument();
    expectNoMetric('Department Mean');
    expect(screen.queryByText('63%')).not.toBeInTheDocument();
    expectNoMetric('Subjects Tracked');
    expect(h.fetchMeans).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Mean score' })).toHaveTextContent('Not available');
    expect(screen.getByRole('region', { name: 'Mean score' })).toHaveTextContent('not a measured zero or an empty cohort');
  });
});
