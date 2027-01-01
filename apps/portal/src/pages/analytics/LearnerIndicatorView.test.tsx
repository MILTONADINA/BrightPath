/** Feature 63 FR-023 (J062): the one-learner indicator screen. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import LearnerIndicatorView from './LearnerIndicatorView';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

const refused = Object.assign(new Error('no'), { response: { status: 403 } });
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LearnerIndicatorView />
    </QueryClientProvider>,
  );

describe('learner indicator screen', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.get).mockImplementation((async (url: string) => {
      if (url.includes('welfare-learners')) throw refused;
      if (url.endsWith('/indicators')) {
        return { data: { data: [{ value_id: 'v1', code: 'engagement', version: 2, sources: ['forum_posts'], value: null, missing: ['forum_posts'], stale: [], window_start: '2026-09-01T00:00:00Z', window_end: '2026-09-30T00:00:00Z', computed_at: '2026-10-01T00:00:00Z' }] } };
      }
      return { data: { data: [{ id: 's1', full_name: 'Amani Otieno', admission_number: 'A1' }], next_cursor: null } };
    }) as never);
  });

  it('opens a picked taught learner and says no data, never zero or a score', async () => {
    show();
    await userEvent.click(await screen.findByRole('combobox', { name: 'Learner' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Amani Otieno (A1)' }));
    expect(await screen.findByRole('cell', { name: 'No data' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Welfare' })).not.toBeInTheDocument();
    expect(backendApi.get).toHaveBeenCalledWith('/analytics/schools/school-1/taught-learners/s1/indicators');
  });

  it('says there is no access when both lists are refused', async () => {
    vi.mocked(backendApi.get).mockRejectedValue(refused);
    show();
    expect(await screen.findByText('You do not have access to this area.')).toBeInTheDocument();
  });
});
