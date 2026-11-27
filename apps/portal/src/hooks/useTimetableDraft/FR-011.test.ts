/**
 * FR-011 (BP-TIMETABLE-PUBLISH-001): publish promotes exactly one validated draft;
 * a lost response is retried with the same intent_id so replay returns the original
 * publication and never creates a second version.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post, get, put } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get, put } }));

import { publishTimetableDraft } from './api';
import { hasPendingIntent, intentKeys, resetTimetableIntents } from './intents';
import { TimetableDraftApiError } from './errors';

const DRAFT = { id: '11111111-1111-4111-8111-111111111111', revision: 4 };
const PUBLISHED = {
  id: '22222222-2222-4222-8222-222222222222',
  version_no: 7,
  state: 'published',
  period_id: '33333333-3333-4333-8333-333333333333',
  school_timezone: 'Africa/Nairobi',
  provenance: { draft_id: DRAFT.id, version_no: 7 },
};

const lostResponse = () => Object.assign(new Error('Network Error'), { response: undefined });
const refusal = (status: number, code: string, details: unknown = null) =>
  Object.assign(new Error('refused'), { response: { status, data: { error: { code, message: 'x', details } } } });

describe('FR-011 publish exactly one validated version with a replayable intent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetTimetableIntents();
  });

  it('FR-011 sends the validated revision as base_version and the intent as Idempotency-Key', async () => {
    post.mockResolvedValueOnce({ data: PUBLISHED });
    const result = await publishTimetableDraft(DRAFT);
    expect(result).toEqual(PUBLISHED);
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/timetables/drafts/${DRAFT.id}/publish`);
    expect(body).toEqual({ intent_id: expect.any(String), base_version: 4 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('FR-011 a retry after a lost response reuses the same intent and returns the original publication', async () => {
    post.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: PUBLISHED });
    await expect(publishTimetableDraft(DRAFT)).rejects.toMatchObject({ outcomeUnknown: true });
    expect(hasPendingIntent(intentKeys.publish(DRAFT.id, DRAFT.revision))).toBe(true);

    const replay = await publishTimetableDraft(DRAFT);
    expect(replay.version_no).toBe(7);
    const first = post.mock.calls[0][1].intent_id;
    const second = post.mock.calls[1][1].intent_id;
    expect(second).toBe(first);
    expect(hasPendingIntent(intentKeys.publish(DRAFT.id, DRAFT.revision))).toBe(false);
  });

  it('FR-011 a 5xx or 429 keeps the intent; a definitive refusal settles it', async () => {
    post.mockRejectedValueOnce(refusal(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    await expect(publishTimetableDraft(DRAFT)).rejects.toBeInstanceOf(TimetableDraftApiError);
    expect(hasPendingIntent(intentKeys.publish(DRAFT.id, DRAFT.revision))).toBe(true);

    post.mockRejectedValueOnce(refusal(409, 'TIMETABLE.RESOURCE_CONFLICT', { resource_kind: 'room' }));
    await expect(publishTimetableDraft(DRAFT)).rejects.toMatchObject({ code: 'TIMETABLE.RESOURCE_CONFLICT', status: 409 });
    expect(hasPendingIntent(intentKeys.publish(DRAFT.id, DRAFT.revision))).toBe(false);
  });

  it('FR-011 each new logical publish gets a fresh intent', async () => {
    post.mockResolvedValue({ data: PUBLISHED });
    await publishTimetableDraft(DRAFT);
    await publishTimetableDraft({ ...DRAFT, revision: 5 });
    expect(post.mock.calls[0][1].intent_id).not.toBe(post.mock.calls[1][1].intent_id);
    expect(post.mock.calls[1][1].base_version).toBe(5);
  });

  it('FR-011 publish addresses the draft route only and never a published-view route', async () => {
    post.mockResolvedValueOnce({ data: PUBLISHED });
    await publishTimetableDraft(DRAFT);
    expect(get).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).not.toMatch(/activate|current/);
  });
});
