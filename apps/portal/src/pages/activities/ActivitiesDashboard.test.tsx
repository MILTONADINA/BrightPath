import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import ActivitiesDashboard from '@/pages/activities/ActivitiesDashboard';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn() },
}));

const activityPage = {
  data: [
    {
      id: 'activity-chess-1',
      activity_name: 'Chess Club',
      activity_type: 'club',
      status: 'active',
      location: 'Hall B',
    },
  ],
  meta: { total: 1, page: 1, limit: 25, hasMore: false },
};

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ActivitiesDashboard />
    </QueryClientProvider>,
  );
}

describe('BPA-ACTIVITIES D4', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue({ data: activityPage });
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: lists the activity register from the backend and offers no participation publication control', async () => {
    renderDashboard();

    expect(await screen.findByText('Chess Club')).toBeTruthy();
    expect(backendApi.get).toHaveBeenCalledWith('/activities', {
      params: { page: 1, limit: 25, search: undefined },
    });
    expect(screen.queryByRole('button', { name: /publish/i })).toBeNull();
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: states that recognition publication is disabled and renders no publish control', async () => {
    renderDashboard();

    await screen.findByText('Chess Club');
    expect(
      screen.getByText(/Publication of results, recognition and media is disabled/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /recognition|publish|withdraw/i })).toBeNull();
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: renders no media publication control on the register', async () => {
    renderDashboard();

    await screen.findByText('Chess Club');
    expect(screen.queryByRole('button', { name: /media|image|photo/i })).toBeNull();
  });

  it('BPA-ACTIVITIES D4: a failed register read shows a retryable error and no rows', async () => {
    vi.mocked(backendApi.get).mockRejectedValue(new Error('denied'));
    renderDashboard();

    expect(
      await screen.findByText('Activities could not be loaded. Try again.'),
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Chess Club')).toBeNull());
  });
});
