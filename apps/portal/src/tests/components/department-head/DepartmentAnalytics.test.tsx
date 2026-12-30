import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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
  return render(<QueryClientProvider client={qc}><DepartmentAnalytics /></QueryClientProvider>);
};

const metric = (label: string) => screen.getAllByText(label)[0].parentElement?.parentElement?.textContent;

describe('DepartmentAnalytics', () => {
  beforeEach(() => {
    h.fetchDepartment.mockReset();
    h.fetchMeans.mockReset();
    h.fetchCoverage.mockReset();
    h.fetchCourses.mockReset();
  });

  it('says "No department assigned" and requests no department data when the HOD has no department', async () => {
    h.fetchDepartment.mockResolvedValue(null);
    wrap();
    expect(await screen.findByText('No department assigned')).toBeInTheDocument();
    expect(h.fetchMeans).not.toHaveBeenCalled();
    expect(h.fetchCourses).not.toHaveBeenCalled();
  });

  it('loads scores, coverage and courses for the HOD department and summarises them', async () => {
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
    expect(await screen.findByRole('heading', { level: 2, name: 'Sciences Department' })).toBeInTheDocument();
    expect(await screen.findByText('55.0%')).toBeInTheDocument();
    expect(metric('Department Mean')).toBe('Department Mean55.0%Good');
    expect(await screen.findByText('63%')).toBeInTheDocument();
    expect(metric('Assessment Coverage')).toBe('Assessment Coverage63%Behind Schedule');
    expect(metric('Courses')).toBe('Courses3In department');
    expect(metric('Subjects Tracked')).toBe('Subjects Tracked2With performance data');
    expect(h.fetchMeans).toHaveBeenCalledWith('dept-9');
    expect(h.fetchCoverage).toHaveBeenCalledWith('dept-9');
    expect(h.fetchCourses).toHaveBeenCalledWith('dept-9');
  });
});
