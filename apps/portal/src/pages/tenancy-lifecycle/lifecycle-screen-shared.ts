/**
 * Shared copy and helpers for the feature 36 tenancy-lifecycle screens
 * (school move, staff transfer, tenant restrict/lift). Every call goes through
 * the backend API; nothing here decides authority, it only renders the
 * server's answer.
 */
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

/** Feature 36 UX: offline state. Lifecycle operations are never queued. */
export const OFFLINE_COPY = 'You are offline; nothing was saved.';

/** Feature 36 UX: denied state is neutral and reveals nothing. */
export const DENIED_COPY = 'This action is not available for your account.';

export const GENERIC_FAILURE_COPY = 'This was not saved. Nothing changed. Try again.';

/** INV-VERIFY-191: no answer, a 408 or an uncoded 5xx says nothing about the save. */
export const OUTCOME_UNKNOWN_COPY =
  'We could not confirm whether this was saved. Try again: the retry sends the same request and cannot apply it twice.';

const REFUSAL_COPY: Record<string, string> = {
  'LIFECYCLE.OPERATION.NOT_GRANTED': DENIED_COPY,
  'LIFECYCLE.STEP_UP.REQUIRED':
    'Confirm your password and a fresh authenticator code, then try again.',
  'LIFECYCLE.INTENT.CONFLICT':
    'This request was already used for a different change. Reload and start again.',
  'SCHOOL.MOVE.TOPOLOGY_INVALID':
    'This school cannot be moved there. Choose another group in your organization.',
  'SCHOOL.MOVE.CONFLICT': 'This school moved since you opened it. Reload and try again.',
  'SCHOOL.PAIR.CONFLICT':
    'This school record is incomplete, so nothing was changed. Contact support.',
  'STAFF.TRANSFER.NOT_SIBLING': 'Staff can only move between schools of the same group.',
  'STAFF.TRANSFER.SCHOOL_ARCHIVED':
    'One of these schools is archived, so staff cannot be transferred. History is kept.',
  'STAFF.TRANSFER.CONFLICT':
    'This staff member’s school changed since you opened it. Reload and try again.',
  'STAFF.TRANSFER.PRINCIPAL_ASSIGNED':
    'This person is the school’s principal. Use a principal transfer instead.',
  'TENANT.RESTRICTION.CONFLICT':
    'The restriction changed since you opened it. Reload to see the recorded state.',
  'RESOURCE.NOT_FOUND': 'This item was not found.',
};

function responseData(error: unknown): unknown {
  return (error as { response?: { data?: unknown } } | null)?.response?.data;
}

export function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

/** Backend refusal code from the error envelope ({ error: { code } } or { code }). */
export function refusalCode(error: unknown): string | null {
  const data = responseData(error);
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  const candidate =
    typeof nested === 'object' && nested !== null
      ? (nested as { code?: unknown }).code
      : (data as { code?: unknown }).code;
  return typeof candidate === 'string' ? candidate : null;
}

/** Clients discriminate by code, never by status alone (features/README item 4). */
export function refusalMessage(error: unknown): string {
  const code = refusalCode(error);
  if (code !== null && code in REFUSAL_COPY) return REFUSAL_COPY[code];
  if (httpStatus(error) === 403) return DENIED_COPY;
  return GENERIC_FAILURE_COPY;
}

/**
 * The message for a failed WRITE. A known refusal keeps its copy; a failure
 * that `describe` can only call generic is "not confirmed" when no answer, a
 * 408 or a 5xx arrived, because the server may have applied it (the screens
 * keep the intent for that retry).
 */
export function saveFailureMessage(error: unknown, describe: (error: unknown) => string = refusalMessage): string {
  const message = describe(error);
  return message === GENERIC_FAILURE_COPY && isSaveOutcomeUnknown(error) ? OUTCOME_UNKNOWN_COPY : message;
}

/** True when the server refused because the operation is not granted/admitted. */
export function isDenied(error: unknown): boolean {
  const code = refusalCode(error);
  return (
    code === 'LIFECYCLE.OPERATION.NOT_GRANTED' ||
    code === 'RELEASE.OPERATION.DISABLED' ||
    (code === null && httpStatus(error) === 403)
  );
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export interface TopologyNode {
  id: string;
  name: string;
  type: string;
  parent_organization_id: string | null;
}

export interface TopologyPage {
  items: TopologyNode[];
  next_cursor: string | null;
}

export const GROUP_ROOT_TYPE = 'group';

/** A leaf school: a non-group node that sits under a group root. */
export function isLeafSchool(node: TopologyNode): boolean {
  return node.type !== GROUP_ROOT_TYPE && node.parent_organization_id !== null;
}

export function isGroupRoot(node: TopologyNode): boolean {
  return node.type === GROUP_ROOT_TYPE && node.parent_organization_id === null;
}

/** Exact-literal confirmation: no trimming, no case folding. */
export function literalMatches(typed: string, literal: string): boolean {
  return literal.length > 0 && typed === literal;
}

/** Convert a datetime-local value (no zone) to an ISO instant in the browser zone. */
export function localInputToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
