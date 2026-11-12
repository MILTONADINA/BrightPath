/**
 * FR-009 (BP-TIMETABLE-DRAFT-001): creating or editing a draft never alters the
 * published version; slot writes are bounded (500 per request, 2,000 per version) and
 * chained by revision; draft errors reach the editor by code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post, get, put } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get, put } }));

import { createTimetableDraft, saveTimetableDraftSlots, validateTimetableDraft } from './api';
import { chunkDraftSlots } from './chunking';
import { describeTimetableDraftError, toTimetableDraftError } from './errors';
import { resetTimetableIntents } from './intents';
import type { TimetableDraftSlotInput } from './types';

const DRAFT_ID = '11111111-1111-4111-8111-111111111111';
const slot = (i: number): TimetableDraftSlotInput => ({
  class_section_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  subject_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  local_day: (i % 5) + 1,
  local_start: '08:00',
  local_end: '08:40',
  local_date_from: '2026-09-07',
  local_date_to: '2026-12-11',
  staff_ids: [],
});
const view = (revision: number, slot_count: number) => ({
  id: DRAFT_ID, name: 'T1', state: 'draft', period_id: 'p', school_timezone: 'Africa/Accra',
  revision, base_version: 3, slot_count, policy_version_id: 'pv', valid: false, errors: [],
});

describe('FR-009 draft edits are separate from the published version', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetTimetableIntents();
  });

  it('FR-009 creates a draft with an intent and never touches a published route', async () => {
    post.mockResolvedValueOnce({ data: view(1, 0) });
    await createTimetableDraft({ name: '  Term 1  ', period_id: 'p' });
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/timetables/drafts');
    expect(body).toEqual({ intent_id: expect.any(String), name: 'Term 1', period_id: 'p' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('FR-009 splits 1,200 slots into replace + append requests chained by revision', async () => {
    put
      .mockResolvedValueOnce({ data: view(2, 500) })
      .mockResolvedValueOnce({ data: view(3, 1000) })
      .mockResolvedValueOnce({ data: view(4, 1200) });
    const progress: number[] = [];
    const slots = Array.from({ length: 1200 }, (_v, i) => slot(i));
    const saved = await saveTimetableDraftSlots({ id: DRAFT_ID, revision: 1 }, slots, (v) => progress.push(v.revision));
    expect(saved.revision).toBe(4);
    expect(progress).toEqual([2, 3, 4]);
    const bodies = put.mock.calls.map((call) => call[1]);
    expect(bodies.map((b) => b.mode)).toEqual(['replace', 'append', 'append']);
    expect(bodies.map((b) => b.base_revision)).toEqual([1, 2, 3]);
    expect(bodies.map((b) => b.slots.length)).toEqual([500, 500, 200]);
    for (const call of put.mock.calls) {
      expect(call[0]).toBe(`/timetables/drafts/${DRAFT_ID}/entries`);
      expect(call[2].headers['Idempotency-Key']).toBe(call[1].intent_id);
    }
    expect(new Set(bodies.map((b) => b.intent_id)).size).toBe(3);
  });

  it('FR-009 refuses more than 2,000 slots before sending anything', async () => {
    const slots = Array.from({ length: 2001 }, (_v, i) => slot(i));
    expect(() => chunkDraftSlots(slots)).toThrow(RangeError);
    await expect(saveTimetableDraftSlots({ id: DRAFT_ID, revision: 1 }, slots)).rejects.toThrow(RangeError);
    expect(put).not.toHaveBeenCalled();
  });

  it('FR-009 an empty set is one replace request that clears the draft', () => {
    expect(chunkDraftSlots([])).toEqual([{ mode: 'replace', slots: [] }]);
  });

  it('FR-009 a stale revision surfaces as a conflict the editor must reload', async () => {
    put.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'TIMETABLE.VERSION_CONFLICT', message: 'x' } } } });
    const error = await saveTimetableDraftSlots({ id: DRAFT_ID, revision: 1 }, [slot(0)]).catch((e) => e);
    expect(error.isConflict).toBe(true);
    expect(describeTimetableDraftError(error, 'save')).toMatch(/changed since you loaded it/);
  });

  it('FR-009 validation is a draft-only call and its errors stay visible by code', async () => {
    post.mockResolvedValueOnce({ data: { ...view(2, 1), errors: [{ type: 'room_collision', slot_no: 1, other_slot_no: 2 }] } });
    const validated = await validateTimetableDraft(DRAFT_ID);
    expect(post.mock.calls[0][0]).toBe(`/timetables/drafts/${DRAFT_ID}/validate`);
    expect(validated.errors).toHaveLength(1);
    const denied = toTimetableDraftError({ response: { status: 403, data: { error: { code: 'TIMETABLE.CAPABILITY_DENIED' } } } });
    expect(describeTimetableDraftError(denied, 'save')).toMatch(/do not have permission to edit timetable drafts/);
  });
});
