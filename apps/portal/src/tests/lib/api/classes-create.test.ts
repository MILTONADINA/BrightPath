// FR-038 AS-CI6: one intent per filled class form, kept on retry.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postClass } from '@/lib/api/classes-create';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a) } }));

const form = { name: 'Form 2B', organization_id: 'o', academic_year_id: 'y', grade_level_id: 'g' };
const sent = (n: number) => post.mock.calls[n][1] as { intent_id: string };
const key = (n: number) =>
  (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

describe('postClass', () => {
  beforeEach(() => post.mockReset().mockResolvedValue({ data: {} }));

  it('keeps the intent on a retry and takes a new one after success', async () => {
    post.mockRejectedValueOnce(new Error('network'));
    await expect(postClass(form)).rejects.toThrow('network');
    await postClass({ ...form });
    await postClass({ ...form });
    expect(sent(1).intent_id).toBe(sent(0).intent_id);
    expect(sent(2).intent_id).not.toBe(sent(1).intent_id);
    expect(key(0)).toBe(sent(0).intent_id);
  });

  it('takes a new intent when the form was changed', async () => {
    post.mockRejectedValueOnce(new Error('network'));
    await expect(postClass(form)).rejects.toThrow('network');
    await postClass({ ...form, name: 'Form 2C' });
    expect(sent(1).intent_id).not.toBe(sent(0).intent_id);
  });
});
