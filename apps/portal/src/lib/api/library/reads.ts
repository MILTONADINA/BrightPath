import { backendApi } from '@/lib/backend-api';
import { decodeLibraryPage, decodeLibraryRecord, textOrNull, type LibraryPage } from './library-request';
import { LIBRARY_LIST_PAGE_SIZE } from './copies-licences';
import type { LibraryLossFact } from './losses';

/**
 * FR-006 read routes (library-custody-reads.controller.ts and
 * library-fine-reads.controller.ts). Every list is a FR-002 cursor page scoped
 * by the server to the caller's tenant and school; the portal sends only the
 * cursor, the page size and the filters the DTO accepts. Money stays the exact
 * decimal string the server sent, always beside its currency, and is never
 * added across rows.
 */
export interface LibraryCustodyTransition {
  id: string;
  copy_id: string;
  version: number;
  event: string;
  condition: string;
  created_at: string;
}

export interface LibraryLossVersion {
  id: string;
  version: number;
  event: string;
  kind: string;
  decision: string | null;
  note: string | null;
  reason: string | null;
  supersedes_version: number | null;
  created_at: string;
}

export interface LibraryLossRecord {
  loss_id: string;
  copy_id: string;
  current_version: number;
  current_kind: string;
  review_state: string;
  versions: LibraryLossVersion[];
}

export interface LibraryFineObligation {
  id: string;
  fine_id: string;
  source_kind: string;
  source_id: string;
  amount: string;
  currency: string;
  policy_version: number;
  fine_status: string | null;
  remaining_headroom: string;
  created_at: string;
}

export interface LibraryFineAppealRead {
  id: string;
  fine_id: string;
  filed_on: string;
  timely: boolean;
  reason: string;
  disputed_amount: string;
  currency: string | null;
  status: string;
  decided_on: string | null;
  decision_reason: string | null;
  appeal_window_ends_on: string | null;
}

export interface LibraryAllocation {
  id: string;
  copy_id: string | null;
  licence_id: string | null;
  status: string | null;
  expiry_date: string;
}

export interface LibraryDeskLoan {
  id: string;
  copy_id: string | null;
  borrower_id: string;
  borrower_type: string;
  borrowed_date: string;
  due_date: string;
  returned_date: string | null;
}

const str = (v: unknown) => String(v ?? '');
const num = (v: unknown) => Number(v ?? 0);
const numOrNull = (v: unknown) => (typeof v === 'number' ? v : null);

function toCustody(r: Record<string, unknown>): LibraryCustodyTransition {
  return { id: str(r.id), copy_id: str(r.copy_id), version: num(r.version), event: str(r.event), condition: str(r.condition), created_at: str(r.created_at) };
}

function toLossVersion(r: Record<string, unknown>): LibraryLossVersion {
  return {
    id: str(r.id),
    version: num(r.version),
    event: str(r.event),
    kind: str(r.kind),
    decision: textOrNull(r.decision),
    note: textOrNull(r.note),
    reason: textOrNull(r.reason),
    supersedes_version: numOrNull(r.supersedes_version),
    created_at: str(r.created_at),
  };
}

export function toLossRecord(r: Record<string, unknown>): LibraryLossRecord {
  const versions = Array.isArray(r.versions) ? r.versions : [];
  return {
    loss_id: str(r.loss_id),
    copy_id: str(r.copy_id),
    current_version: num(r.current_version),
    current_kind: str(r.current_kind),
    review_state: str(r.review_state),
    versions: versions.map((v) => toLossVersion((v ?? {}) as Record<string, unknown>)),
  };
}

/** One server loss record as the append-only facts the history list renders. */
export function lossRecordFacts(record: LibraryLossRecord): LibraryLossFact[] {
  return record.versions.map((v) => ({
    id: v.id,
    loss_id: record.loss_id,
    version: v.version,
    event: v.event,
    kind: v.kind,
    decision: v.decision,
    copy_id: record.copy_id,
    note: v.note,
    reason: v.reason,
    supersedes_version: v.supersedes_version,
    created_at: v.created_at || null,
  }));
}

function toObligation(r: Record<string, unknown>): LibraryFineObligation {
  return {
    id: str(r.id),
    fine_id: str(r.fine_id),
    source_kind: str(r.source_kind),
    source_id: str(r.source_id),
    amount: str(r.amount),
    currency: str(r.currency),
    policy_version: num(r.policy_version),
    fine_status: textOrNull(r.fine_status),
    remaining_headroom: str(r.remaining_headroom),
    created_at: str(r.created_at),
  };
}

function toAppeal(r: Record<string, unknown>): LibraryFineAppealRead {
  return {
    id: str(r.id),
    fine_id: str(r.fine_id),
    filed_on: str(r.filed_on),
    timely: r.timely === true,
    reason: str(r.reason),
    disputed_amount: str(r.disputed_amount),
    currency: textOrNull(r.currency),
    status: str(r.status),
    decided_on: textOrNull(r.decided_on),
    decision_reason: textOrNull(r.decision_reason),
    appeal_window_ends_on: textOrNull(r.appeal_window_ends_on),
  };
}

function toAllocation(r: Record<string, unknown>): LibraryAllocation {
  return { id: str(r.id), copy_id: textOrNull(r.copy_id), licence_id: textOrNull(r.licence_id), status: textOrNull(r.status), expiry_date: str(r.expiry_date) };
}

function toDeskLoan(r: Record<string, unknown>): LibraryDeskLoan {
  return {
    id: str(r.id),
    copy_id: textOrNull(r.copy_id),
    borrower_id: str(r.borrower_id),
    borrower_type: str(r.borrower_type),
    borrowed_date: str(r.borrowed_date),
    due_date: str(r.due_date),
    returned_date: textOrNull(r.returned_date),
  };
}

function query(cursor: string | null, filters: Record<string, string> = {}) {
  const params = new URLSearchParams({ limit: String(LIBRARY_LIST_PAGE_SIZE), ...filters });
  if (cursor) params.set('cursor', cursor);
  return params;
}

async function readPage<T>(path: string, map: (r: Record<string, unknown>) => T, cursor: string | null, filters?: Record<string, string>): Promise<LibraryPage<T>> {
  const { data } = await backendApi.get(`${path}?${query(cursor, filters)}`);
  return decodeLibraryPage(data, map);
}

/** GET /library/copies/:id/custody — append-only custody transitions. */
export const fetchCopyCustodyPage = (copyId: string, cursor: string | null) =>
  readPage(`/library/copies/${encodeURIComponent(copyId)}/custody`, toCustody, cursor);

/** GET /library/losses — each loss with every appended version. */
export const fetchLossRecordsPage = (cursor: string | null) => readPage('/library/losses', toLossRecord, cursor);

/** GET /library/losses/:id */
export async function fetchLossRecord(lossId: string): Promise<LibraryLossRecord> {
  const { data } = await backendApi.get(`/library/losses/${encodeURIComponent(lossId)}`);
  return toLossRecord(decodeLibraryRecord(data));
}

/** GET /library/fines/obligations — amount and remaining headroom per source. */
export const fetchFineObligationsPage = (cursor: string | null) =>
  readPage('/library/fines/obligations', toObligation, cursor);

/** GET /library/fine-appeals — with the inclusive appeal window end date. */
export const fetchFineAppealsPage = (cursor: string | null) => readPage('/library/fine-appeals', toAppeal, cursor);

/** GET /library/reservations/allocations — copy and licence reservations. */
export const fetchAllocationsPage = (cursor: string | null, status?: string) =>
  readPage('/library/reservations/allocations', toAllocation, cursor, status ? { status } : {});

/** GET /library/loans?copy_id=&open=true — the open loan on one copy. */
export async function findOpenLoanForCopy(copyId: string): Promise<LibraryDeskLoan | null> {
  const page = await readPage('/library/loans', toDeskLoan, null, { copy_id: copyId, open: 'true' });
  return page.rows[0] ?? null;
}
