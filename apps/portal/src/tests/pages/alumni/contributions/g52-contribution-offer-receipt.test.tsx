/**
 * G5.2 / INV-VERIFY-191 (alumni contributions, feature 44): every
 * contribution save runs through `useContributionSubmit`. Driven through
 * "Record offer": no answer, an abort, a 408 or any 5xx (including a 503 that
 * names no release gate, which the list shows as "degraded") is "Checking
 * whether this was saved" and "Check status" replays the same intent id and
 * Idempotency-Key; a coded 409 or a release 503 is a refusal. Real dialog,
 * hook and API client; only the HTTP client and the connection are mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { OfferContributionDialog } from '@/pages/alumni/contributions/OfferContributionDialog';
import { ALUMNUS_ID, RELATIONSHIP_ID, httpError, renderWithQuery } from './contribution-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (api.post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function offer() {
  const onDone = vi.fn();
  renderWithQuery(
    <OfferContributionDialog open alumniId={ALUMNUS_ID} alumniName="Amina Otieno"
      relationshipVersionId={RELATIONSHIP_ID} onClose={vi.fn()} onDone={onDone} />,
  );
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByLabelText('Goods'));
  fireEvent.change(within(dialog).getByLabelText(/Description/), { target: { value: 'Ten laptops' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Record offer' }));
  return onDone;
}

describe('G5.2 contribution offer: recorded only with the server receipt', () => {
  beforeEach(() => api.post.mockReset());

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no release code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s is "checking whether this was saved" and Check status reuses the intent', async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: { id: 'c1', state: 'OFFERED' } });
    const onDone = offer();
    expect(await screen.findByTestId('contribution-indeterminate')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it.each([
    ['a coded 409 refusal', httpError(409, 'relationship_stale')],
    ['a release 503', httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE')],
  ])('%s is a refusal, never "checking"', async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure);
    offer();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('contribution-indeterminate')).not.toBeInTheDocument();
  });
});
