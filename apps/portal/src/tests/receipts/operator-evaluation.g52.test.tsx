/**
 * G5.2 / INV-VERIFY-191, feature 94: an operator evaluation. An unknown outcome
 * and a coded refusal both keep the intent of that school and transition; only
 * a success starts a new one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { evaluateSubject } from '@/pages/platform/operator-duties/operator-duties-api';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const sent = () =>
  api.post.mock.calls.map((call) => ({
    id: call[1].intent_id,
    key: call[2].headers['Idempotency-Key'],
  }));

describe('operator evaluation receipts (G5.2)', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.post.mockResolvedValue({ data: {} });
  });

  it.each([
    ['a 503', answered(503)],
    ['a 408', answered(408)],
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a coded 409', answered(409, { error: { code: 'IDEMPOTENCY_KEY_REUSED' } })],
  ])('after %s the same act is sent with the same intent', async (name, failure) => {
    api.post.mockRejectedValueOnce(failure);
    await expect(evaluateSubject('school', name)).rejects.toBe(failure);
    await evaluateSubject('school', name);
    const [first, retry] = sent();
    expect(retry).toEqual(first);
    expect(first.id).toBe(first.key);
  });

  it('starts a new intent after a success, and another school never shares one', async () => {
    await evaluateSubject('school', 'a.publish');
    await evaluateSubject('school', 'a.publish');
    await evaluateSubject('sibling', 'a.publish');
    expect(new Set(sent().map((s) => s.key)).size).toBe(3);
  });
});
