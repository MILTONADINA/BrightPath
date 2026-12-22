import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'jest-axe';
import { DepartmentAnalytics } from '@/components/department-head/DepartmentAnalytics';

const reads = vi.hoisted(() => ({
  department: vi.fn(),
  means: vi.fn(),
  coverage: vi.fn(),
  courses: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'hod-1', tenant_id: 'tenant-1' } }),
}));
vi.mock('@/lib/api/hod', () => ({
  fetchDepartmentForHOD: reads.department,
  fetchDepartmentMeanScores: reads.means,
  fetchDepartmentAssessmentCoverage: reads.coverage,
  fetchDepartmentCoursesList: reads.courses,
}));

function mountScreen(cached = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (cached) {
    client.setQueryData(['hod-department', 'hod-1'], { id: 'old-department', name: 'Previous school' });
    client.setQueryData(['department-mean-scores', 'old-department'], [
      { subject_code: 'OLD', mean_value: 95, term_name: 'Previous term' },
    ]);
  }
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/analytics']}>
        <main aria-label="Department analytics">
          <Routes>
            <Route path="/analytics" element={<DepartmentAnalytics />} />
            <Route path="/hod/dashboard" element={<h1>Department dashboard</h1>} />
          </Routes>
        </main>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function expectUnavailable() {
  expect(screen.getByRole('heading', { name: 'Department Analytics' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Not available');
  expect(screen.getByRole('alert')).toHaveTextContent('No scores or coverage have been loaded.');
  expect(screen.getByRole('alert')).toHaveTextContent('not a measured zero or an empty cohort');
  expect(screen.queryByText(/\d+(\.\d+)?%/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Good|Needs Attention|On Track|Behind Schedule/)).not.toBeInTheDocument();
  expect(screen.queryByText('No department assigned')).not.toBeInTheDocument();
  expect(screen.queryByText('Previous school Department')).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByText('Subject Performance')).not.toBeInTheDocument();
  expect(screen.queryByText('Coverage Trend')).not.toBeInTheDocument();
  for (const read of Object.values(reads)) expect(read).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  reads.department.mockResolvedValue({ id: 'department-1', name: 'Sciences' });
  reads.means.mockRejectedValue(new Error('Department mean scores are not available.'));
  reads.coverage.mockRejectedValue(new Error('Coverage unavailable'));
  reads.courses.mockResolvedValue([]);
});

describe('actual DepartmentAnalytics unavailable screen', () => {
  it('shows an immediate axe-clean unavailable state without zeroes, severity or requests', async () => {
    const { container } = mountScreen();
    expectUnavailable();
    expect((await axe(container)).violations).toEqual([]);
    expectUnavailable();
  });

  it('ignores stale cached department and scores instead of exposing another school or term', async () => {
    const { container } = mountScreen(true);
    expectUnavailable();
    expect((await axe(container)).violations).toEqual([]);
    expectUnavailable();
  });

  it('lets the keyboard reach and activate the existing dashboard link without a dead retry', async () => {
    const user = userEvent.setup();
    mountScreen();
    expectUnavailable();
    await user.tab();
    const link = screen.getByRole('link', { name: 'Back to department dashboard' });
    expect(link).toHaveAttribute('href', '/hod/dashboard');
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Department dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    for (const read of Object.values(reads)) expect(read).not.toHaveBeenCalled();
  });
});
