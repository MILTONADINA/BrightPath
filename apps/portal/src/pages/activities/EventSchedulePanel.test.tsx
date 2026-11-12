import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import EventSchedulePanel from '@/pages/activities/EventSchedulePanel';
import type { ActivityOperationId } from '@/pages/activities/activitiesApi';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const ACTIVITY = '55555555-5555-4555-8555-555555555555';
const v1 = {
  id: '66666666-6666-4666-8666-666666666666',
  activity_id: ACTIVITY,
  current_version: 1,
  status: 'scheduled',
  starts_at: '2026-11-20T08:00:00Z',
  ends_at: '2026-11-20T10:00:00Z',
  location: 'Hall B',
};
const page = (rows: unknown[]) => ({ data: { data: rows, has_more: false, next_cursor: null } });
const scheduleOnly = new Set<ActivityOperationId>(['ACTIVITY_EVENT_SCHEDULE']);

function wrap(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe('US-03.3 event schedule screen', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.put).mockReset();
    vi.mocked(backendApi.post).mockReset();
  });

  it('US-03.3: shows a loading skeleton, then "No events yet" with the online-only notice and no schedule control by default', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page([]) as never);
    wrap(<EventSchedulePanel activityId={ACTIVITY} />);

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeTruthy();
    expect(await screen.findByText('No events yet')).toBeTruthy();
    expect(screen.getByText(/Online only/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /schedule event|change/i })).toBeNull();
    expect(backendApi.get).toHaveBeenCalledWith('/activities/events', {
      params: expect.objectContaining({ limit: 25, activity_id: ACTIVITY }),
    });
  });

  it('US-03.3: a failed read shows an error with retry', async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce({ response: { status: 500, data: {} } });
    vi.mocked(backendApi.get).mockResolvedValueOnce(page([v1]) as never);
    wrap(<EventSchedulePanel activityId={ACTIVITY} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('1')).toBeTruthy();
  });

  it('US-03.3: a 403 typed refusal renders the denied state', async () => {
    vi.mocked(backendApi.get).mockRejectedValue({
      response: { status: 403, data: { error: { code: 'ACTIVITY.CAPABILITY.NOT_GRANTED' } } },
    });
    wrap(<EventSchedulePanel activityId={ACTIVITY} enabledOperations={scheduleOnly} />);

    expect(await screen.findByText(/You do not have access to the event schedule/)).toBeTruthy();
  });

  it('US-03.3: a stale base version opens a conflict dialog showing both versions and keeps the saved one', async () => {
    const v2 = { ...v1, current_version: 2, location: 'Sports field' };
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce(page([v1]) as never)
      .mockResolvedValue(page([v2]) as never);
    vi.mocked(backendApi.put).mockRejectedValue({
      response: { status: 409, data: { error: { code: 'ACTIVITY.EVENT.STALE_BASE_VERSION' } } },
    });
    wrap(<EventSchedulePanel activityId={ACTIVITY} enabledOperations={scheduleOnly} />);

    fireEvent.click(await screen.findByRole('button', { name: /Change event starting/ }));
    fireEvent.change(screen.getByLabelText('Location (optional)'), { target: { value: 'Hall C' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save schedule' }));

    expect(await screen.findByText('This event changed after you opened it')).toBeTruthy();
    expect(screen.getByText('Your change (based on version 1)')).toBeTruthy();
    expect(screen.getByText('Saved version 2')).toBeTruthy();
    expect(screen.getByText('Hall C')).toBeTruthy();
    expect(screen.getAllByText('Sports field').length).toBeGreaterThan(0);

    const [path, body, config] = vi.mocked(backendApi.put).mock.calls[0] as [
      string,
      { intent_id: string; base_version: number },
      { headers: Record<string, string> },
    ];
    expect(path).toBe(`/activities/events/${v1.id}`);
    expect(body.base_version).toBe(1);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
  });
});
