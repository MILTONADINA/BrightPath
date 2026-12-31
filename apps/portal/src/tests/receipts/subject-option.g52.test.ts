/**
 * G5.2 / INV-VERIFY-191, J081: the subject option writes. An unknown outcome
 * and a coded refusal both keep the intent of that exact form; a success or a
 * changed form starts a new one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { submitOption } from '@/pages/academic/options/submit-option';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const sent = () =>
  api.post.mock.calls.map((call) => ({ id: call[1].id, key: call[2].headers['Idempotency-Key'] }));

describe('subject option receipts (G5.2)', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.post.mockResolvedValue({ data: {} });
  });

  it.each([
    ['a 503', answered(503)],
    ['a 408', answered(408)],
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a coded 409', answered(409, { error: { code: 'SELECTION_ALREADY_RECORDED' } })],
  ])('after %s the same form is sent with the same intent and id', async (name, failure) => {
    api.post.mockRejectedValueOnce(failure);
    await expect(submitOption('select', { groupId: name })).rejects.toBe(failure);
    await submitOption('select', { groupId: name });
    const [first, retry] = sent();
    expect(retry).toEqual(first);
    expect(first.id).toBe(first.key);
  });

  it('starts a new intent after a success, and keeps the named record on a transition', async () => {
    await submitOption('confirm', { id: 'r1' });
    await submitOption('confirm', { id: 'r1' });
    const [first, second] = sent();
    expect(second.key).not.toBe(first.key);
    expect([first.id, second.id]).toEqual(['r1', 'r1']);
  });
});
