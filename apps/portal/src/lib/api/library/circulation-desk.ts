import { backendApi } from '@/lib/backend-api';
import {
  decodeLibraryRecord,
  intentHeaders,
  textOrNull,
  unwrapLibraryBody,
} from './library-request';

/**
 * FR-006 Circulation desk (FR-017 loan, FR-020 return, FR-019 reservation).
 * Request bodies follow CommitCopyLoanDto, ReturnBookDto, ReserveAllocationDto
 * and CancelAllocationDto exactly. ReturnBookDto declares no `intent_id`, so a
 * return carries its intent only as the Idempotency-Key header; the server's
 * return is itself replay-safe (library-return.helper.ts answers a second return
 * with the first result).
 */
export type LibraryBorrowerType = 'student' | 'staff';

export interface LibraryBorrowerInput {
  borrower_id: string;
  borrower_type: LibraryBorrowerType;
}

export interface CommitLoanInput extends LibraryBorrowerInput {
  copy_id: string;
  /** Tenant-local calendar date, YYYY-MM-DD. */
  due_date: string;
  expected_version: number;
}

export interface LibraryLoan {
  id: string;
  borrower_id: string;
  borrower_type: string;
  due_date: string;
}

export interface LibraryReturn extends LibraryLoan {
  returned_date: string | null;
  conditionDisputed: boolean;
}

export interface LibraryReturnResult {
  loan: LibraryReturn;
  /** null when the separate fine lookup could not be made or does not apply. */
  hasUnpaidFine: boolean | null;
}

export interface ReserveInput extends LibraryBorrowerInput {
  resource_kind: 'copy' | 'licence';
  resource_id: string;
}

export interface LibraryReservation {
  id: string;
  expiry_date: string | null;
  status: string | null;
}

function toLoan(r: Record<string, unknown>): LibraryLoan {
  return {
    id: String(r.id ?? ''),
    borrower_id: String(r.borrower_id ?? ''),
    borrower_type: String(r.borrower_type ?? ''),
    due_date: String(r.due_date ?? ''),
  };
}

function toReservation(r: Record<string, unknown>): LibraryReservation {
  return { id: String(r.id ?? ''), expiry_date: textOrNull(r.expiry_date), status: textOrNull(r.status) };
}

/** POST /library/loans: one physical copy, one borrower, the custody version read. */
export async function commitLibraryLoan(input: CommitLoanInput, intentId: string): Promise<LibraryLoan> {
  const { data } = await backendApi.post('/library/loans', { ...input, intent_id: intentId }, intentHeaders(intentId));
  return toLoan(decodeLibraryRecord(data));
}

/**
 * Fines are separate obligations and never block a return (BLUEPRINT 5.2). The
 * lookup runs only after the return is recorded, and its failure never turns a
 * recorded return into an error. GET /library/fines filters by student only.
 */
async function hasPendingFine(loan: LibraryReturn): Promise<boolean | null> {
  if (loan.borrower_type !== 'student' || !loan.borrower_id) return null;
  try {
    const params = new URLSearchParams({ studentId: loan.borrower_id, status: 'pending' });
    const { data } = await backendApi.get(`/library/fines?${params}`);
    const rows = unwrapLibraryBody(data);
    return Array.isArray(rows) ? rows.length > 0 : null;
  } catch {
    return null;
  }
}

/** POST /library/return/:borrowingId. */
export async function returnLibraryLoan(
  borrowingId: string,
  conditionDisputed: boolean,
  intentId: string,
): Promise<LibraryReturnResult> {
  const { data } = await backendApi.post(
    `/library/return/${encodeURIComponent(borrowingId)}`,
    conditionDisputed ? { conditionDisputed: true } : {},
    intentHeaders(intentId),
  );
  const r = decodeLibraryRecord(data);
  const loan: LibraryReturn = {
    ...toLoan(r),
    returned_date: textOrNull(r.returned_date),
    conditionDisputed: r.conditionDisputed === true,
  };
  return { loan, hasUnpaidFine: await hasPendingFine(loan) };
}

/** POST /library/allocation-reservations; the hold period comes from school policy. */
export async function reserveLibraryAllocation(input: ReserveInput, intentId: string): Promise<LibraryReservation> {
  const { data } = await backendApi.post(
    '/library/allocation-reservations',
    { ...input, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toReservation(decodeLibraryRecord(data));
}

/** POST /library/allocation-reservations/:id/cancel. */
export async function cancelLibraryReservation(id: string, intentId: string): Promise<LibraryReservation> {
  const { data } = await backendApi.post(
    `/library/allocation-reservations/${encodeURIComponent(id)}/cancel`,
    { intent_id: intentId },
    intentHeaders(intentId),
  );
  return toReservation(decodeLibraryRecord(data));
}

/**
 * The legacy return path refuses a second return that has no stored first
 * result with 400 "Book already returned" (library-return.helper.ts).
 * OPEN QUESTION (FR-006): the backend has no dedicated code for this, so the
 * desk matches the exact message; a registered code would remove that.
 */
export function isAlreadyReturnedError(error: unknown): boolean {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  const message =
    typeof data === 'object' && data !== null
      ? ((data as { error?: { message?: unknown } }).error?.message ?? (data as { message?: unknown }).message)
      : undefined;
  return message === 'Book already returned';
}

/** True when a calendar date (YYYY-MM-DD prefix) is before another. */
export function isBeforeDay(due: string, other: string): boolean {
  return due.slice(0, 10) < other.slice(0, 10);
}
