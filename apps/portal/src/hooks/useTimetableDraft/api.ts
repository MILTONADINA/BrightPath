/**
 * Backend calls for the timetable draft and publish operations (feature 89).
 *
 * Every call goes through the NestJS backend (`backendApi`); nothing touches Supabase.
 * These routes address draft versions only: no function here reads or writes the
 * published projection, so editing a draft can never change what learners see.
 */
import { backendApi } from '@/lib/api/backendApi';
import { fetchAllRows } from '@/lib/api/pagination';
import { chunkDraftSlots } from './chunking';
import { toTimetableDraftError } from './errors';
import {
  bodyDigest,
  intentFor,
  intentKeys,
  settleIntent,
  settleIntentAfterFailure,
} from './intents';
import type {
  TimetableDraftCreateInput,
  TimetableDraftOption,
  TimetableDraftPeriod,
  TimetableDraftSlotInput,
  TimetableDraftView,
  TimetablePublishedView,
} from './types';

const DRAFTS = '/timetables/drafts';

/** Run one effectful call under its logical-operation intent. */
async function withIntent<T>(key: string, call: (intentId: string) => Promise<T>): Promise<T> {
  const intentId = intentFor(key);
  try {
    const result = await call(intentId);
    settleIntent(key);
    return result;
  } catch (raw) {
    const error = toTimetableDraftError(raw);
    settleIntentAfterFailure(key, error);
    throw error;
  }
}

const idempotency = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

/** POST /timetables/drafts: a new draft version bound to the school and period. */
export function createTimetableDraft(input: TimetableDraftCreateInput): Promise<TimetableDraftView> {
  const name = input.name.trim();
  return withIntent(intentKeys.create(input.period_id, name), async (intentId) => {
    const { data } = await backendApi.post<TimetableDraftView>(
      DRAFTS,
      { intent_id: intentId, name, period_id: input.period_id },
      idempotency(intentId),
    );
    return data;
  });
}

/** GET /timetables/drafts/:id: the draft with its last validation report. */
export async function fetchTimetableDraft(draftId: string): Promise<TimetableDraftView> {
  try {
    const { data } = await backendApi.get<TimetableDraftView>(`${DRAFTS}/${encodeURIComponent(draftId)}`);
    return data;
  } catch (raw) {
    throw toTimetableDraftError(raw);
  }
}

/**
 * PUT /timetables/drafts/:id/entries, as many times as needed (max 500 slots each).
 * Each request is a compare-and-set on the revision the previous one returned, so a
 * concurrent edit by someone else fails with TIMETABLE.VERSION_CONFLICT instead of
 * being overwritten. `onProgress` receives the draft after every accepted chunk so
 * the caller always holds the latest revision, even if a later chunk fails.
 */
export async function saveTimetableDraftSlots(
  draft: Pick<TimetableDraftView, 'id' | 'revision'>,
  slots: readonly TimetableDraftSlotInput[],
  onProgress?: (view: TimetableDraftView) => void,
): Promise<TimetableDraftView> {
  const chunks = chunkDraftSlots(slots);
  let revision = draft.revision;
  let latest: TimetableDraftView | null = null;
  for (const [index, chunk] of chunks.entries()) {
    const key = intentKeys.saveChunk(draft.id, revision, index, bodyDigest(chunk));
    const baseRevision = revision;
    latest = await withIntent(key, async (intentId) => {
      const { data } = await backendApi.put<TimetableDraftView>(
        `${DRAFTS}/${encodeURIComponent(draft.id)}/entries`,
        { intent_id: intentId, base_revision: baseRevision, mode: chunk.mode, slots: chunk.slots },
        idempotency(intentId),
      );
      return data;
    });
    revision = latest.revision;
    onProgress?.(latest);
  }
  // chunkDraftSlots always yields at least one chunk.
  return latest as TimetableDraftView;
}

/**
 * POST /timetables/drafts/:id/validate. A deliberate, deterministic validation; it
 * has no effect on the published timetable, so it carries no intent.
 */
export async function validateTimetableDraft(draftId: string): Promise<TimetableDraftView> {
  try {
    const { data } = await backendApi.post<TimetableDraftView>(
      `${DRAFTS}/${encodeURIComponent(draftId)}/validate`,
    );
    return data;
  } catch (raw) {
    throw toTimetableDraftError(raw);
  }
}

/**
 * POST /timetables/drafts/:id/publish with the validated revision as base_version.
 * The intent is keyed by (draft, revision): a retry after a lost response reuses it
 * and the server returns the original publication, never a second version.
 */
export function publishTimetableDraft(
  draft: Pick<TimetableDraftView, 'id' | 'revision'>,
): Promise<TimetablePublishedView> {
  return withIntent(intentKeys.publish(draft.id, draft.revision), async (intentId) => {
    const { data } = await backendApi.post<TimetablePublishedView>(
      `${DRAFTS}/${encodeURIComponent(draft.id)}/publish`,
      { intent_id: intentId, base_version: draft.revision },
      idempotency(intentId),
    );
    return data;
  });
}

/** Academic periods (terms) a draft can be bound to; keyset pages of 100. */
export async function fetchTimetableDraftPeriods(): Promise<TimetableDraftPeriod[]> {
  const rows = await fetchAllRows<TimetableDraftPeriod>(
    (after) =>
      backendApi.get('/academic/terms', { params: { limit: 100, ...(after ? { after } : {}) } }),
    { resource: 'Academic terms' },
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    start_date: row.start_date ?? null,
    end_date: row.end_date ?? null,
  }));
}

interface FacilityRow {
  id: string;
  name?: string | null;
}

/**
 * Rooms come from the facilities list (bounded by the backend). A refusal means the
 * caller may not read rooms; the editor then offers no room choice rather than guessing.
 */
export async function fetchTimetableDraftRooms(): Promise<TimetableDraftOption[] | null> {
  try {
    const { data } = await backendApi.get<FacilityRow[] | { data?: FacilityRow[] }>(
      '/maintenance/facilities',
    );
    const rows = Array.isArray(data) ? data : (data?.data ?? []);
    return rows.map((row) => ({ id: row.id, label: row.name?.trim() || 'Unnamed room' }));
  } catch {
    return null;
  }
}

/** Offerings mapped to one class section (feature 89 FR-022.2). */
export async function fetchTimetableSlotOfferings(classSectionId: string): Promise<TimetableDraftOption[]> {
  const { data } = await backendApi.get<{ items: TimetableDraftOption[] }>('/timetables/options/offerings', {
    params: { class_section_id: classSectionId },
  });
  return data.items;
}
