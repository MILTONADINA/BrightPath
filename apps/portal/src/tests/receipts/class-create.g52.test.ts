/**
 * G5.2 / INV-VERIFY-191, feature 31: the class create. An unknown outcome and a
 * coded refusal both keep the intent of that exact form, so the same form sent
 * again is one intent; a success or a changed form starts a new one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { postClass } from '@/lib/api/classes-create';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const sentKeys = () => api.post.mock.calls.map((call) => call[2].headers['Idempotency-Key']);

describe('class create receipts (G5.2)', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.post.mockResolvedValue({ data: {} });
  });

  it.each([
    ['a 503', answered(503)],
    ['a 408', answered(408)],
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a coded 404', answered(404, { error: { code: 'RESOURCE.NOT_FOUND' } })],
  ])('after %s the same form is sent with the same intent', async (name, failure) => {
    const form = { name };
    api.post.mockRejectedValueOnce(failure);
    await expect(postClass(form)).rejects.toBe(failure);
    await postClass(form);
    const [first, retry] = sentKeys();
    expect(retry).toBe(first);
    expect(api.post.mock.calls[1][1]).toEqual({ name, intent_id: first });
  });

  it('starts a new intent for a changed form and after a success', async () => {
    api.post.mockRejectedValueOnce(answered(503));
    await expect(postClass({ name: 'A' })).rejects.toBeDefined();
    await postClass({ name: 'B' });
    await postClass({ name: 'B' });
    expect(new Set(sentKeys()).size).toBe(3);
  });
});
