import { afterEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
  },
}));

import { decideGradeVersion, fetchGradeReviewQueue } from '@/lib/api/academic-publication/grade-reviews';

function throttled(): Error {
  return Object.assign(new Error('Request failed with status code 429'), {
    isAxiosError: true,
    response: { status: 429, headers: { 'retry-after-short': '1' }, data: {} },
  });
}

/**
 * BP-GRADE-APPROVE-001: after a quick run of decisions the queue read can meet
 * the backend's short-window throttle. A read is safe to repeat, so it is
 * retried once after the stated seconds instead of emptying the review queue;
 * a second refusal is still surfaced.
 */
describe('BP-GRADE-APPROVE-001 review queue read under the short throttle', () => {
  afterEach(() => {
    get.mockReset();
    post.mockReset();
    vi.useRealTimers();
  });

  it('retries one short-window 429 and returns the queue', async () => {
    vi.useFakeTimers();
    const page = { data: [{ id: 'v1' }], next_cursor: null };
    get.mockRejectedValueOnce(throttled()).mockResolvedValueOnce({ data: page });
    const read = fetchGradeReviewQueue('a1');
    await vi.advanceTimersByTimeAsync(1000);
    await expect(read).resolves.toEqual(page);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('surfaces a second 429 instead of retrying again', async () => {
    vi.useFakeTimers();
    get.mockRejectedValue(throttled());
    const read = fetchGradeReviewQueue('a1');
    const settled = expect(read).rejects.toBeDefined();
    await vi.advanceTimersByTimeAsync(5000);
    await settled;
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('retries one short-window 429 on a decision with the same intent and Idempotency-Key', async () => {
    vi.useFakeTimers();
    const view = { id: 'v1', state: 'APPROVED' };
    post.mockRejectedValueOnce(throttled()).mockResolvedValueOnce({ data: view });
    const decided = decideGradeVersion('v1', { decision: 'APPROVE', reason: 'ok', conflict_declared: false });
    await vi.advanceTimersByTimeAsync(1000);
    await expect(decided).resolves.toEqual(view);
    expect(post).toHaveBeenCalledTimes(2);
    const [first, second] = post.mock.calls;
    expect(second[1]).toEqual(first[1]);
    expect(second[2]).toEqual(first[2]);
    expect((first[2] as { headers: Record<string, string> }).headers['Idempotency-Key']).toBe(
      (first[1] as { intent_id: string }).intent_id,
    );
  });
});
