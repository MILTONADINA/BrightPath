/**
 * G5.2 / INV-VERIFY-191 (alumni success stories, FR-008): every story save
 * runs through `useStoryIntent`. Driven through the claim-verification step:
 * no answer, an abort, a 408 or any 5xx without a known code leaves the step
 * unconfirmed with "Check status", which replays the same intent id and
 * Idempotency-Key; a coded 409 is a conflict, never "check status". Real
 * editor, hooks and API client; only the HTTP client is mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import {
  happyBackend,
  httpError,
  networkError,
  renderEditor,
  saveDraft,
  verifyClaim,
} from '@/pages/alumni/success-stories/__tests__/story-fixtures';

const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const claims = () => h.post.mock.calls.filter((c) => String(c[0]).endsWith('/claim-verifications'));

describe('G5.2 success-story saves: confirmed only with the server receipt', () => {
  beforeEach(() => {
    h.post.mockReset();
    h.get.mockReset();
    h.post.mockImplementation(happyBackend());
  });

  it.each([
    ['a network error (no answer)', networkError()],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a save is unconfirmed, and Check status replays the same intent', async (_l, failure) => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    h.post.mockRejectedValueOnce(failure);
    await verifyClaim(user);
    expect(await screen.findByRole('button', { name: 'Check status' })).toBeInTheDocument();
    expect(screen.getByTestId('story-claim-status')).not.toHaveTextContent('confirmed by the server');
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(screen.getByTestId('story-claim-status')).toHaveTextContent('confirmed by the server'));
    expect(claims()).toHaveLength(2);
    expect(claims()[1][1]).toEqual(claims()[0][1]);
    expect(claims()[1][2].headers['Idempotency-Key']).toBe(claims()[0][2].headers['Idempotency-Key']);
  });

  it('a coded 409 is a conflict with a reload, never an unconfirmed save', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    h.post.mockRejectedValueOnce(httpError(409, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'));
    await verifyClaim(user);
    expect(await screen.findByRole('alert')).toHaveAttribute('data-error-kind', 'conflict');
    expect(screen.queryByRole('button', { name: 'Check status' })).toBeNull();
  });
});
