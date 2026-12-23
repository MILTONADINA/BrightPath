/**
 * G5.2 / INV-VERIFY-191 (tertiary progression decisions): every decision
 * write runs through `useDecisionWrite` and shows its failure with
 * `refusalText`. Driven through "Record discontinuation": no answer, an
 * abort, a 408 or any 5xx without a known code reads "We could not confirm
 * whether the decision was saved" (never "The decision was not saved.
 * Nothing changed.") and the retry reuses the intent id and Idempotency-Key;
 * a coded 409 keeps its refusal copy. Real dialog, hook and API client; only
 * the HTTP client and the connection are mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StandingDecisionDialog } from '@/pages/tertiary/progression/StandingDecisionDialog';
import { ORG, RULE_ID, denied, refusal, renderWithClient } from '@/pages/tertiary/progression/__tests__/write-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const RECORDED = { data: { id: 'd1', kind: 'DISCONTINUATION', outcome_code: 'GOOD', version_no: 1, supersedes_id: null,
  notice_ref: 'notice-x', appeal_until: '2026-12-01T00:00:00Z', support_start: null, support_end: null, replayed: false } };
const UNKNOWN = /We could not confirm whether the decision was saved/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (api.post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

async function decide() {
  const user = userEvent.setup();
  renderWithClient(<StandingDecisionDialog organizationId={ORG} mode="discontinue" open correcting={null} onClose={vi.fn()} />);
  await user.type(screen.getByLabelText(/Learner reference/), 'L-001');
  await user.type(await screen.findByLabelText(/Standing rule version id/), RULE_ID);
  await user.type(screen.getByLabelText(/Outcome code/), 'GOOD');
  await user.type(screen.getByLabelText(/Calculation version/), 'calc-v3');
  await user.type(screen.getByLabelText(/Calculated value/), '1.85');
  await user.type(screen.getByLabelText(/Evidence source reference/), 'results-batch-7');
  await user.type(screen.getByLabelText(/^Reason/), 'Rule 4.2 applied to semester results.');
  await user.click(screen.getByRole('button', { name: 'Record discontinuation' }));
  return user;
}

describe('G5.2 standing decision: recorded only with the server receipt', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockRejectedValue(denied());
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s is "not confirmed", never "not saved", and the retry reuses the intent', async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce(RECORDED);
    const user = await decide();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/was not saved\. Nothing changed/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record discontinuation' }));
    expect(await screen.findByText(/Version 1 recorded/)).toBeInTheDocument();
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 keeps its refusal copy, never "not confirmed"', async () => {
    api.post.mockRejectedValueOnce(refusal(409, 'TERTIARY.STATE.CONFLICT'));
    await decide();
    await waitFor(() => expect(screen.getByText(/These records changed since you opened them/)).toBeInTheDocument());
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
