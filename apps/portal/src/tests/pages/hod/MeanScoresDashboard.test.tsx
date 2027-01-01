import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  fetchHeadedDepartments: vi.fn(),
  fetchDepartmentMeans: vi.fn(),
}));
vi.mock('@/lib/api/hod/department-means', () => api);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { organization_id: 'school-1' } }),
}));

import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MeanScoresDashboard />
    </QueryClientProvider>,
  );

const row = {
  subject_id: 's',
  subject_name: 'Physics',
  class_id: 'c',
  class_name: 'Form 1',
  learner_count: 5,
  mean_score: '70.00',
  max_value: '100',
  mean_status: 'CALCULATED',
};

describe('MeanScoresDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchHeadedDepartments.mockResolvedValue({
      items: [{ id: 'd1', name: 'Sciences' }],
      next_cursor: null,
    });
    api.fetchDepartmentMeans.mockResolvedValue({ items: [row], next_cursor: 'n' });
  });

  it('shows the headed department, its means and the next page', async () => {
    mount();
    expect(await screen.findByText('70.00 of 100')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Department' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(api.fetchDepartmentMeans).toHaveBeenLastCalledWith('d1', 'n');
  });

  it('says so to a person who heads no department and reads no scores', async () => {
    api.fetchHeadedDepartments.mockResolvedValue({ items: [], next_cursor: null });
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('do not head');
    expect(api.fetchDepartmentMeans).not.toHaveBeenCalled();
  });

  it('shows a failed read as a failure, never as no scores', async () => {
    api.fetchDepartmentMeans.mockRejectedValue(new Error('500'));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.queryByText(/No subject and class/)).toBeNull();
  });
});
