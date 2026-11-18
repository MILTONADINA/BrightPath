import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * US-63.2 / FR-005 (feature 63 spec API table): the portal reads the review
 * queue from GET /analytics/support-cues and records a review with the body
 * { intent_id, outcome, note? }, sending the same intent as the
 * Idempotency-Key so a retry replays instead of reviewing twice.
 */
const mockGet = vi.hoisted(() => vi.fn());
const mockPost = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet, post: mockPost } }));

import { fetchSupportCueQueue, reviewSupportCue } from '@/lib/api/analytics';

const SCHOOL = '70000000-0000-4000-8000-000000000001';
const CUE = 'f0000000-0000-4000-8000-000000000001';
const INTENT = 'a0000000-0000-4000-8000-000000000001';

describe('US-63.2 support cue client', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('US-63.2 reads the review queue from the spec path for the school, page <= 100', async () => {
    mockGet.mockResolvedValueOnce({ data: { rows: [], nextCursor: null, totalOpen: 0 } });
    await fetchSupportCueQueue(SCHOOL);
    expect(mockGet).toHaveBeenCalledWith('/analytics/support-cues', {
      params: { organization_id: SCHOOL, limit: 50 },
    });
  });

  it('US-63.2 a review posts { intent_id, outcome } with a matching Idempotency-Key', async () => {
    mockPost.mockResolvedValueOnce({ data: { state: 'CONFIRMED_BY_HUMAN' } });
    await reviewSupportCue(CUE, 'CONFIRM', INTENT);
    expect(mockPost).toHaveBeenCalledWith(
      `/analytics/support-cues/${CUE}/review`,
      { intent_id: INTENT, outcome: 'CONFIRM' },
      { headers: { 'Idempotency-Key': INTENT } },
    );
  });

  it('US-63.2 a NEEDS_INFO review sends the note that records the request', async () => {
    mockPost.mockResolvedValueOnce({ data: { state: 'UNDER_REVIEW' } });
    await reviewSupportCue(CUE, 'NEEDS_INFO', INTENT, 'Please add the forum export');
    expect(mockPost).toHaveBeenCalledWith(
      `/analytics/support-cues/${CUE}/review`,
      { intent_id: INTENT, outcome: 'NEEDS_INFO', note: 'Please add the forum export' },
      { headers: { 'Idempotency-Key': INTENT } },
    );
  });
});
