import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import ActivitiesDashboard from '@/pages/activities/ActivitiesDashboard';
import MediaPublicationReviewPanel from '@/pages/activities/MediaPublicationReviewPanel';
import type { ActivityOperationId } from '@/pages/activities/activitiesApi';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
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

const resultPage = {
  data: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      participation_id: '22222222-2222-4222-8222-222222222222',
      current_version: 1,
      value: 'Second place, regional round',
      source_ref: 'score-sheet-7',
      recognition_state: null,
    },
  ],
  has_more: false,
  next_cursor: null,
};

const empty = { data: [], has_more: false, next_cursor: null };

function routeGet(path: string) {
  if (path === '/activities') return Promise.resolve({ data: activityPage });
  if (path === '/activities/results') return Promise.resolve({ data: resultPage });
  return Promise.resolve({ data: empty });
}

function wrap(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const recordOnly: ReadonlySet<ActivityOperationId> = new Set<ActivityOperationId>([
  'ACTIVITY_PARTICIPATION_RECORD',
  'ACTIVITY_PARTICIPATION_WITHDRAW',
  'ACTIVITY_RESULT_RECORD',
  'ACTIVITY_RESULT_CORRECT',
]);

describe('BPA-ACTIVITIES D4', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockImplementation(((path: string) => routeGet(path)) as never);
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo', async () => {
    wrap(<ActivitiesDashboard enabledOperations={recordOnly} />);

    expect(await screen.findByText('Chess Club')).toBeTruthy();
    expect(backendApi.get).toHaveBeenCalledWith('/activities', {
      params: { page: 1, limit: 25, search: undefined },
    });
    fireEvent.click(screen.getByRole('button', { name: /Open schedule and roster for Chess Club/ }));
    fireEvent.click(screen.getByRole('tab', { name: 'Participation' }));
    expect(await screen.findByRole('button', { name: 'Record participation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /publish/i })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(await screen.findByText('Second place, regional round')).toBeTruthy();
    expect(screen.getByText('Not published')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /publish|photo|image/i })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld', async () => {
    wrap(<ActivitiesDashboard reviewResultId={resultPage.data[0].id} />);

    await screen.findByText('Chess Club');
    expect(screen.getByText(/Publication of results, recognition and media is disabled/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(await screen.findByText('Not published')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Recognition review' }));
    expect(screen.getByText('Recognition withheld')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /recognition|publish|withdraw/i })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication', async () => {
    wrap(<ActivitiesDashboard enabledOperations={recordOnly} />);
    await screen.findByText('Chess Club');
    for (const name of ['Schedule', 'Participation', 'Results', 'Recognition review']) {
      fireEvent.click(screen.getByRole('tab', { name }));
      expect(screen.queryByRole('button', { name: /media|image|photo/i })).toBeNull();
    }

    const loadReviewFacts = vi.fn().mockResolvedValue({
      consent_state: 'MISSING',
      audience: 'guardians_of_participants',
      read_at: '2026-11-12T08:00:00Z',
      scan_state: 'CLEAN',
    });
    wrap(
      <MediaPublicationReviewPanel
        mediaObjectId="33333333-3333-4333-8333-333333333333"
        learnerId="44444444-4444-4444-8444-444444444444"
        enabledOperations={new Set<ActivityOperationId>([...recordOnly, 'ACTIVITY_MEDIA_PUBLISH'])}
        loadReviewFacts={loadReviewFacts}
      />,
    );
    expect(await screen.findByText('No consent on record')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Publish image/i })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('BPA-ACTIVITIES D4: a failed register read shows a retryable error and no rows', async () => {
    vi.mocked(backendApi.get).mockRejectedValue(new Error('denied'));
    wrap(<ActivitiesDashboard />);

    expect(await screen.findByText('Activities could not be loaded. Try again.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Chess Club')).toBeNull());
  });
});

describe('US-03.5', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockImplementation(((path: string) => routeGet(path)) as never);
  });

  it('US-03.5: with no enabled operations the Results tab offers no recognition review and the review tab has no result', async () => {
    wrap(<ActivitiesDashboard />);
    await screen.findByText('Chess Club');

    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(await screen.findByText('Second place, regional round')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /review recognition/i })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Recognition review' }));
    expect(screen.getByText(/No result is under recognition review/)).toBeTruthy();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('US-03.5: when recognition publish is enabled, "Review recognition" opens the review screen for that result', async () => {
    wrap(
      <ActivitiesDashboard
        enabledOperations={new Set<ActivityOperationId>(['ACTIVITY_RECOGNITION_PUBLISH'])}
      />,
    );
    await screen.findByText('Chess Club');

    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    fireEvent.click(await screen.findByRole('button', { name: /review recognition/i }));

    expect(screen.getByRole('tab', { name: 'Recognition review' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Recognition withheld')).toBeTruthy();
    expect(screen.getByText(/Review facts are unavailable/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish recognition' })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});
