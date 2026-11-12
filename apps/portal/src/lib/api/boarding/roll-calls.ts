/**
 * Roll-call API (US-06.4, FR-004).
 *
 * POST /boarding/roll-calls { dormitory_id, roll_date } opens (or returns) the
 * one roll for that dormitory and day; every placed learner starts UNMARKED.
 * PUT /boarding/roll-calls/{id} { base_version, entries[1..200], intent_id }
 * is compare-and-set: a stale base is kept and refused with
 * BOARDING.ROLL_CALL.STALE_ROSTER (both versions retained).
 * GET /boarding/roll-calls/{id} returns the current version, its entries
 * (keyset-paged by learner id via `next_after`) and every kept stale
 * submission with author and time.
 *
 * Nothing here is cached or saved on the device: roll call is online only.
 */
import { backendApi } from '../backendApi';
import {
  CUSTODY_PAGE_LIMIT,
  intentHeaders,
  type CustodyIntent,
} from '@/components/boarding/custody/custody-request';

export type RollCallStatus = 'UNMARKED' | 'PRESENT_OBSERVED' | 'NOT_SEEN';
export const ROLL_CALL_STATUSES: readonly RollCallStatus[] = [
  'UNMARKED',
  'PRESENT_OBSERVED',
  'NOT_SEEN',
];

/** Anything outside the closed vocabulary is UNMARKED, never a default mark. */
export function toRollCallStatus(value: unknown): RollCallStatus {
  return value === 'PRESENT_OBSERVED' || value === 'NOT_SEEN' ? value : 'UNMARKED';
}

export interface RollCallHeader {
  id: string;
  dormitory_id: string;
  roll_date: string;
  version: number;
}

export interface RollCallEntry {
  learner_id: string;
  status: RollCallStatus;
  marked_by: string | null;
  marked_at: string | null;
}

export interface RollCallSubmissionVersion {
  id: string;
  base_version: number | null;
  submitted_by: string | null;
  submitted_at: string | null;
  entries: { learner_id: string; status: RollCallStatus }[];
}

export interface RollCallView {
  roll_call: RollCallHeader;
  entries: RollCallEntry[];
  conflicting_submissions: RollCallSubmissionVersion[];
}

/** A roster is read in pages of 100; five pages bound one dormitory read. */
const MAX_ROSTER_PAGES = 5;

function str(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

function toHeader(raw: Record<string, unknown>): RollCallHeader {
  return {
    id: String(raw.id ?? ''),
    dormitory_id: String(raw.dormitory_id ?? ''),
    roll_date: String(raw.roll_date ?? ''),
    version: typeof raw.version === 'number' ? raw.version : 0,
  };
}

function toSubmission(raw: Record<string, unknown>): RollCallSubmissionVersion {
  const entries = Array.isArray(raw.entries) ? (raw.entries as Record<string, unknown>[]) : [];
  return {
    id: String(raw.id ?? ''),
    base_version: typeof raw.base_version === 'number' ? raw.base_version : null,
    submitted_by: str(raw.submitted_by),
    submitted_at: str(raw.submitted_at),
    entries: entries.map((entry) => ({
      learner_id: String(entry.learner_id ?? ''),
      status: toRollCallStatus(entry.status),
    })),
  };
}

export async function openRollCall(
  input: { dormitory_id: string; roll_date: string },
  intent: CustodyIntent,
): Promise<RollCallHeader> {
  const { data } = await backendApi.post<Record<string, unknown>>(
    '/boarding/roll-calls',
    { dormitory_id: input.dormitory_id, roll_date: input.roll_date },
    intentHeaders(intent),
  );
  return toHeader(data ?? {});
}

/** The full roster (bounded) plus every kept stale submission. */
export async function fetchRollCall(rollCallId: string, restarted = false): Promise<RollCallView> {
  const path = `/boarding/roll-calls/${encodeURIComponent(rollCallId)}`;
  const entries: RollCallEntry[] = [];
  let after: string | undefined;
  let header: RollCallHeader | null = null;
  let conflicts: RollCallSubmissionVersion[] = [];
  for (let page = 0; page < MAX_ROSTER_PAGES; page += 1) {
    const { data } = await backendApi.get<Record<string, unknown>>(path, {
      params: { limit: CUSTODY_PAGE_LIMIT, ...(after ? { after } : {}) },
    });
    const body = data ?? {};
    const pageHeader = toHeader((body.roll_call ?? {}) as Record<string, unknown>);
    // A version change between pages means the roster moved: start over once
    // rather than stitching two versions together.
    if (header && pageHeader.version !== header.version) {
      if (restarted) throw new Error('Roll call changed while loading');
      return fetchRollCall(rollCallId, true);
    }
    header = pageHeader;
    if (page === 0 && Array.isArray(body.conflicting_submissions)) {
      conflicts = (body.conflicting_submissions as Record<string, unknown>[]).map(toSubmission);
    }
    for (const raw of (Array.isArray(body.entries) ? body.entries : []) as Record<string, unknown>[]) {
      entries.push({
        learner_id: String(raw.student_id ?? raw.learner_id ?? ''),
        status: toRollCallStatus(raw.status),
        marked_by: str(raw.marked_by),
        marked_at: str(raw.marked_at),
      });
    }
    const next = str(body.next_after);
    if (!next) break;
    after = next;
  }
  return {
    roll_call: header ?? toHeader({}),
    entries,
    conflicting_submissions: conflicts,
  };
}

export interface SubmitRollCallResult {
  id: string;
  version: number;
  submission_id: string | null;
}

export async function submitRollCall(
  rollCallId: string,
  input: { base_version: number; entries: { learner_id: string; status: RollCallStatus }[] },
  intent: CustodyIntent,
): Promise<SubmitRollCallResult> {
  const { data } = await backendApi.put<Record<string, unknown>>(
    `/boarding/roll-calls/${encodeURIComponent(rollCallId)}`,
    {
      base_version: input.base_version,
      entries: input.entries.map((entry) => ({ learner_id: entry.learner_id, status: entry.status })),
      intent_id: intent.intentId,
    },
    intentHeaders(intent),
  );
  const body = data ?? {};
  return {
    id: String(body.id ?? rollCallId),
    version: typeof body.version === 'number' ? body.version : input.base_version + 1,
    submission_id: str(body.submission_id),
  };
}
