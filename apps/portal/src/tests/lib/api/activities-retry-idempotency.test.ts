import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: (...args: unknown[]) => mockPost(...args),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { cancelActivitySession, createActivitySession, recordSessionAttendance } from '@/lib/api/activities/core';

const keyOf = (call: number): string => mockPost.mock.calls[call][2].headers['Idempotency-Key'];

describe('activity mutations keep one Idempotency-Key per user intent', () => {
  beforeEach(() => mockPost.mockReset());

  it('retrying a failed session create sends the same key, a new submission a new key', async () => {
    const form = { activity_id: 'act-retry', session_date: '2026-10-24', location: 'Hall' };
    mockPost.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({ data: { id: 's1' } });

    await expect(createActivitySession(form as never)).rejects.toThrow('Network Error');
    await createActivitySession(form as never);
    expect(keyOf(1)).toBe(keyOf(0));

    await createActivitySession(form as never);
    expect(keyOf(2)).not.toBe(keyOf(1));
  });

  it('retrying a timed-out attendance save replays the same key', async () => {
    const attendees = [{ studentId: 'st-1', present: true }];
    mockPost.mockRejectedValueOnce({ response: { status: 503 } }).mockResolvedValue({});

    await expect(recordSessionAttendance('ses-retry', attendees)).rejects.toBeDefined();
    await recordSessionAttendance('ses-retry', attendees);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('retrying a failed cancel replays the same key', async () => {
    mockPost.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({ data: { id: 'ses-c' } });

    await expect(cancelActivitySession('ses-c', 'Rain')).rejects.toThrow('Network Error');
    await cancelActivitySession('ses-c', 'Rain');
    expect(keyOf(1)).toBe(keyOf(0));
  });
});
