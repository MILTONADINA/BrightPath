import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

  it('shows unavailable rather than inferring no department, without requesting department data', async () => {
    h.fetchDepartment.mockResolvedValue(null);
    wrap();
    expect(await screen.findByRole('alert')).toHaveTextContent('Not available');
    expect(screen.queryByText('No department assigned')).not.toBeInTheDocument();
    expect(h.fetchDepartment).not.toHaveBeenCalled();
    expect(h.fetchMeans).not.toHaveBeenCalled();
    expect(h.fetchCoverage).not.toHaveBeenCalled();
    expect(h.fetchCourses).not.toHaveBeenCalled();
  });

  it('does not turn mock success data into fabricated metrics for an unavailable producer', async () => {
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
    expect(await screen.findByRole('heading', { name: 'Department Analytics' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sciences Department' })).not.toBeInTheDocument();
    expect(screen.queryByText('55.0%')).not.toBeInTheDocument();
    expectNoMetric('Department Mean');
    expect(screen.queryByText('63%')).not.toBeInTheDocument();
    expectNoMetric('Assessment Coverage');
    expectNoMetric('Courses');
    expectNoMetric('Subjects Tracked');
    expect(h.fetchMeans).not.toHaveBeenCalled();
    expect(h.fetchCoverage).not.toHaveBeenCalled();
    expect(h.fetchCourses).not.toHaveBeenCalled();
    expect(h.fetchDepartment).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Not available');
    expect(screen.getByRole('alert')).toHaveTextContent('No scores or coverage have been loaded.');
    expect(screen.getByRole('alert')).toHaveTextContent('not a measured zero or an empty cohort');
  });
});
