/**
 * G5.2 / INV-VERIFY-191 (clinical emergency, referral, screening and billing
 * actions): every action classifies its failure with `classifyClinicalError`.
 * Driven through the break-glass emergency action: no answer, an abort, a 408
 * or any 5xx (coded or not) is "not confirmed" with the outage banner, the
 * draft is locked and "Retry the same request" replays the same intent id and
 * Idempotency-Key; a coded 409 is a refusal, never "not confirmed". Real page,
 * hooks and API client; only the HTTP client and the disclosure vocabulary
 * are mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn(), patch: vi.fn() } }));
vi.mock('@/hooks/clinical/useClinicalEmergency', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/clinical/useClinicalEmergency')>(
    '@/hooks/clinical/useClinicalEmergency',
  );
  return {
    ...actual,
    useEmergencyDisclosureScopes: () => ({ options: [{ value: 'clinical_lead', label: 'Clinical lead only' }], available: true }),
  };
});

import { backendApi } from '@/lib/api/backendApi';
import EmergencyActionPage from '@/pages/clinical/emergency/EmergencyActionPage';

const LEARNER = '6f1c2d3e-4a5b-4c6d-8e7f-901234567890';
const post = vi.mocked(backendApi.post);
const keyOf = (call: number) => post.mock.calls[call][2]?.headers?.['Idempotency-Key'];
const RECORDED = { data: { id: 'a1', review_state: 'review_required', dispatch_state: 'sent', replayed: true } };
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });

async function act() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/clinical/emergency?learner_id=${LEARNER}`]}>
        <EmergencyActionPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: /minimum disclosure/i }));
  await user.click(await screen.findByRole('option', { name: 'Clinical lead only' }));
  await user.type(screen.getByRole('textbox', { name: /reason/i }), 'Learner collapsed in class');
  await user.click(screen.getByRole('button', { name: 'Record break-glass action' }));
  return user;
}

describe('G5.2 clinical emergency action: recorded only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a coded 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a coded 503 with no release code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s is "not confirmed", the draft is locked and the retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(RECORDED);
    const user = await act();
    expect(await screen.findByTestId('not-confirmed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record break-glass action' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry the same request' }));
    await screen.findByTestId('emergency-recorded');
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(keyOf(0)).toEqual(expect.any(String));
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, never "not confirmed"', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'CONFLICT' } }));
    await act();
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('not-confirmed')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry the same request' })).not.toBeInTheDocument();
  });
});
