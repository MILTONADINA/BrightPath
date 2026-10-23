import { describe, it, expect, vi } from 'vitest';
import { runKeyedActivityMutation } from '@/lib/api/activities/idempotency';

const keyOf = (send: ReturnType<typeof vi.fn>, call: number): string =>
  (send.mock.calls[call][0] as { headers: Record<string, string> }).headers['Idempotency-Key'];

describe('runKeyedActivityMutation', () => {
  it('reuses the key when the same action is retried after a network failure', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce('ok');
    await expect(runKeyedActivityMutation('/a/retry', { n: 1 }, send)).rejects.toThrow('Network Error');
    await runKeyedActivityMutation('/a/retry', { n: 1 }, send);
    expect(keyOf(send, 1)).toBe(keyOf(send, 0));
  });

  it('uses a fresh key once the action succeeded', async () => {
    const send = vi.fn().mockResolvedValue('ok');
    await runKeyedActivityMutation('/a/done', { n: 1 }, send);
    await runKeyedActivityMutation('/a/done', { n: 1 }, send);
    expect(keyOf(send, 1)).not.toBe(keyOf(send, 0));
  });

  it('uses a different key for a different body', async () => {
    const send = vi.fn().mockRejectedValue(new Error('Network Error'));
    await expect(runKeyedActivityMutation('/a/body', { n: 1 }, send)).rejects.toThrow();
    await expect(runKeyedActivityMutation('/a/body', { n: 2 }, send)).rejects.toThrow();
    expect(keyOf(send, 1)).not.toBe(keyOf(send, 0));
  });

  it('uses a fresh key after a definitive 400 rejection', async () => {
    const send = vi.fn().mockRejectedValueOnce({ response: { status: 400 } }).mockResolvedValueOnce('ok');
    await expect(runKeyedActivityMutation('/a/bad', {}, send)).rejects.toBeDefined();
    await runKeyedActivityMutation('/a/bad', {}, send);
    expect(keyOf(send, 1)).not.toBe(keyOf(send, 0));
  });

  it('keeps the key after a 409 in-flight answer', async () => {
    const send = vi.fn().mockRejectedValueOnce({ response: { status: 409 } }).mockResolvedValueOnce('ok');
    await expect(runKeyedActivityMutation('/a/409', {}, send)).rejects.toBeDefined();
    await runKeyedActivityMutation('/a/409', {}, send);
    expect(keyOf(send, 1)).toBe(keyOf(send, 0));
  });
});
