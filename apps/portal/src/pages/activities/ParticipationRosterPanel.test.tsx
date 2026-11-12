import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import ParticipationRosterPanel from '@/pages/activities/ParticipationRosterPanel';
import type { ActivityOperationId } from '@/pages/activities/activitiesApi';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const ACTIVITY = '55555555-5555-4555-8555-555555555555';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const enrolled = {
  id: '88888888-8888-4888-8888-888888888888',
  activity_id: ACTIVITY,
  learner_id: LEARNER,
  learner_display_name: 'Ama Serwaa Akosua Mensah-Bonsu',
  period_id: 'term-1',
  status: 'enrolled',
};
const page = (rows: unknown[]) => ({ data: { data: rows, has_more: false, next_cursor: null } });
const ops = new Set<ActivityOperationId>([
  'ACTIVITY_PARTICIPATION_RECORD',
  'ACTIVITY_PARTICIPATION_WITHDRAW',
]);
const refusal = (code: string) => ({
  response: { status: 422, data: { error: { code: `ACTIVITY.PARTICIPATION.${code}` } } },
});

function wrap(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText(/Learner ID/), { target: { value: LEARNER } });
  fireEvent.change(screen.getByLabelText(/Period/), { target: { value: 'term-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Record participation' }));
}

describe('US-03.2 participation roster', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue(page([]) as never);
  });

  it('US-03.2: shows the empty roster and no record or withdraw control while the operations are disabled', async () => {
    wrap(<ParticipationRosterPanel activityId={ACTIVITY} />);

    expect(await screen.findByText('No participations recorded yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /record participation|withdraw/i })).toBeNull();
  });

  it.each([
    ['CONSENT_MISSING', 'Consent not on record'],
    ['CUSTODY_UNRESOLVED', 'Guardian responsibility not confirmed'],
    ['NOT_ELIGIBLE', 'Not eligible for this activity'],
  ])('US-03.2: a %s refusal renders a plain-language refusal row and records nothing', async (code, title) => {
    vi.mocked(backendApi.post).mockRejectedValue(refusal(code));
    wrap(<ParticipationRosterPanel activityId={ACTIVITY} enabledOperations={ops} />);
    await screen.findByText('No participations recorded yet');

    fillAndSubmit();

    expect(await screen.findByText(new RegExp(`Not recorded: ${title}`))).toBeTruthy();
    expect(screen.getAllByText(/Nothing was recorded/).length).toBeGreaterThan(0);
    expect(screen.getByText('No participations recorded yet')).toBeTruthy();
  });

  it('US-03.2: the submit is single-flight and a retry replays the same intent_id and Idempotency-Key', async () => {
    let release: (value: unknown) => void = () => undefined;
    vi.mocked(backendApi.post)
      .mockRejectedValueOnce(new Error('network lost'))
      .mockImplementationOnce(() => new Promise((resolve) => (release = resolve)) as never);
    wrap(<ParticipationRosterPanel activityId={ACTIVITY} enabledOperations={ops} />);
    await screen.findByText('No participations recorded yet');

    fillAndSubmit();
    await screen.findByText(/not confirmed/);
    fireEvent.click(screen.getByRole('button', { name: 'Record participation' }));
    const busy = await screen.findByRole('button', { name: 'Recording...' });
    fireEvent.click(busy);
    fireEvent.click(busy);

    expect(backendApi.post).toHaveBeenCalledTimes(2);
    const calls = vi.mocked(backendApi.post).mock.calls as unknown as [
      string,
      { intent_id: string; learner_id: string },
      { headers: Record<string, string> },
    ][];
    expect(calls[0][0]).toBe(`/activities/${ACTIVITY}/participations`);
    expect(calls[1][1].intent_id).toBe(calls[0][1].intent_id);
    expect(calls[1][2].headers['Idempotency-Key']).toBe(calls[0][1].intent_id);
    expect(calls[0][1]).not.toHaveProperty('consent_state');
    release({ data: enrolled });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Record participation' })).toBeTruthy());
  });

  it('US-03.2: withdrawing asks for confirmation and states no conduct or ability judgment is made', async () => {
    vi.mocked(backendApi.get).mockResolvedValue(page([enrolled]) as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: { ...enrolled, status: 'withdrawn' } } as never);
    wrap(<ParticipationRosterPanel activityId={ACTIVITY} enabledOperations={ops} />);

    fireEvent.click(await screen.findByRole('button', { name: `Withdraw ${enrolled.learner_display_name}` }));
    expect(screen.getByText(/does not record anything about conduct or ability/)).toBeTruthy();
    expect(backendApi.post).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw participation' }));
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0] as unknown as [
      string,
      { intent_id: string },
      { headers: Record<string, string> },
    ];
    expect(path).toBe(`/activities/participations/${enrolled.id}/withdraw`);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
