/**
 * Feature 33 shared copy and failure classification for the portal
 * security-ops screens (FR-008, FR-009).
 *
 * Clients discriminate by the envelope `code`, never by HTTP status alone
 * (features/README.md convention). Copy here never claims physical
 * completion: no "all clear", no "round complete", no "site safe", no
 * "cleared" (the SecurityManualProcedurePanel copy gate is the check).
 */
import { useRef, useMemo } from 'react';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export const SECURITY_OPS_UI_COPY = Object.freeze({
  denied: 'You do not have access',
  releaseUnavailable: "This is not available in your school's release.",
  loadFailed: 'Could not load. Try again.',
  accessEnded: "Your access to this incident's evidence has ended. Nothing from it is shown.",
  offlineBanner:
    'You are offline. This portal queues nothing: no visitor, round, incident or work-order change is saved until you are back online.',
  unreachableBanner:
    'BrightPath cannot reach the server. Nothing is queued or saved until it is reachable again.',
  visitorProcedureRecorded:
    'Staff recorded that the entry procedure was performed. This is not a clearance and grants no access.',
  visitorExpired: 'Expired, not confirmed departed',
  siteSafetyNotDecided: 'Site safety has not been decided by the safety authority.',
  noRoundsToday: "No rounds assigned today. Follow the school's manual patrol procedure.",
  noVisitors: 'No visitor entries recorded for your school yet.',
  noIncidents: 'No incident summaries are available to you.',
  noWorkOrders: 'No work orders recorded for your school yet.',
  notSaved: 'This was not saved. Your entries are kept. Check them and try again.',
});

export type SecurityOpsFailureKind = 'denied' | 'unreachable' | 'access_ended' | 'refused';

type ErrorEnvelope = { response?: { status?: number; data?: unknown } } | null | undefined;

export function securityOpsStatus(error: unknown): number | undefined {
  return (error as ErrorEnvelope)?.response?.status;
}

function envelopeError(error: unknown): Record<string, unknown> | null {
  const data = (error as ErrorEnvelope)?.response?.data;
  if (!data || typeof data !== 'object') return null;
  const nested = (data as { error?: unknown }).error;
  if (nested && typeof nested === 'object') return nested as Record<string, unknown>;
  return data as Record<string, unknown>;
}

export function securityOpsCode(error: unknown): string | null {
  const code = envelopeError(error)?.code;
  return typeof code === 'string' ? code : null;
}

/** The school's release does not offer the operation at all. */
export function isSecurityOpsReleaseUnavailable(error: unknown): boolean {
  return securityOpsCode(error) === 'RELEASE.OPERATION.DISABLED';
}

/** The `fields` (visitor identity) or `missing` (work-order evidence) detail. */
export function securityOpsDetailList(error: unknown, key: 'fields' | 'missing'): string[] {
  const details = envelopeError(error)?.details;
  if (!details || typeof details !== 'object') return [];
  const list = (details as Record<string, unknown>)[key];
  return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : [];
}

export const SECURITY_INCIDENT_ACCESS_ENDED = 'SECURITY.INCIDENT.ACCESS_ENDED';
export const SECURITY_VISITOR_IDENTITY_REQUIRED = 'SECURITY.VISITOR.IDENTITY_REQUIRED';
export const SECURITY_VISITOR_FIELD_NOT_PERMITTED = 'SECURITY.VISITOR.FIELD_NOT_PERMITTED';
export const FACILITY_WORK_ORDER_EVIDENCE_REQUIRED = 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED';

const DENIED_CODES = new Set([
  'SECURITY.CAPABILITY.REQUIRED',
  'SECURITY.SCOPE.SCHOOL_REQUIRED',
  'SECURITY.RECORD.NOT_FOUND',
  'SECURITY.ROUND.NOT_ASSIGNED',
  'RELEASE.OPERATION.DISABLED',
]);

const UNREACHABLE_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

/**
 * Denied answers are neutral and never hint at existence: a 404 for another
 * school's record and a 403 for a missing capability read the same. No
 * response at all, or a 5xx, means the backend is unreachable (FR-008).
 */
export function classifySecurityOpsFailure(error: unknown): SecurityOpsFailureKind {
  const code = securityOpsCode(error);
  if (code === SECURITY_INCIDENT_ACCESS_ENDED) return 'access_ended';
  if (code && UNREACHABLE_CODES.has(code)) return 'unreachable';
  if (code && DENIED_CODES.has(code)) return 'denied';
  const status = securityOpsStatus(error);
  if (status === undefined || status >= 500) return 'unreachable';
  if (status === 401 || status === 403 || status === 404) return 'denied';
  return 'refused';
}

const REFUSAL_COPY: Record<string, string> = {
  SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED:
    'No one is appointed to record safety decisions. Ask a school administrator to name a person.',
  SECURITY_LIFECYCLE_AUTHORITY_REQUIRED: 'Only the appointed safety person can record this.',
  SECURITY_LIFECYCLE_SELF_DECISION:
    'You raised, reported or carried out this work, so another appointed person must decide.',
  SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED:
    'You recorded the stop on this work. A second appointed person must release it.',
  SECURITY_LIFECYCLE_STALE_OR_REUSED: 'A newer decision exists. Check the history and try again.',
  'SECURITY.VERSION.APPROVER_REQUIRED':
    'Only a person the school named for this record may publish it. Ask a school administrator to name one.',
  'SECURITY.VERSION.SELF_APPROVAL':
    'You drafted this version, so another named person must publish it.',
  'SECURITY.VERSION.STALE': 'A newer version was published after this draft. Draft it again.',
  'SECURITY.VERSION.ALREADY_PUBLISHED': 'This draft has already been published.',
  SECURITY_ROUND_APPROVER_NOT_NAMED:
    'No one is named for round assignments. Ask a school administrator to name a person.',
  SECURITY_ROUND_APPROVER_REQUIRED:
    'Only a person the school named for round assignments can do this.',
  SECURITY_ROUND_SCHOOL_NOT_RECORDED:
    'This round has no school recorded, so no one can be assigned to it.',
  SECURITY_ROUND_SCHOOL_NOT_GRANTED: 'You may not record rounds for this school.',
  'SECURITY.VISITOR.PROCEDURE_UNCONFIGURED':
    'Your school has no entry procedure configured, so nothing is collected. Ask an administrator to configure it, and follow the manual entry procedure meanwhile.',
  [SECURITY_VISITOR_IDENTITY_REQUIRED]:
    "Your school's entry procedure needs the fields shown below. Fill them in and save again.",
  [SECURITY_VISITOR_FIELD_NOT_PERMITTED]:
    "Your school's entry procedure does not collect some of these fields. They were removed; save again.",
  'SECURITY.VISITOR.ENTRY_CLOSED':
    'This entry is already closed. Reload the register to see its history.',
  'SECURITY.RETENTION.UNCONFIGURED':
    'No lawful retention class is configured, so no evidence is collected. Ask an administrator.',
  'SECURITY.INCIDENT.INFERENCE_FORBIDDEN':
    'Incident records cannot carry a risk or danger label. Remove it and save again.',
  [FACILITY_WORK_ORDER_EVIDENCE_REQUIRED]:
    'Closing this work order needs the completion evidence listed below. Add it and close again.',
  'FACILITY.WORK_ORDER.TYPE_UNCONFIGURED':
    'This work-order type has no completion evidence configured. Ask a facilities administrator.',
  'FACILITY.WORK_ORDER.STATE_INVALID': 'The work order changed. Reload the list and try again.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This request was already used for different details. Change a field or reload, then save again.',
  'VALIDATION.FIELD_INVALID': 'Some fields are not valid. Check them and save again.',
  'VALIDATION.FIELD_REQUIRED': 'A required field is empty. Fill it in and save again.',
};

/** Typed next action for a refused save; never reads as success. */
export function securityOpsRefusalText(error: unknown): string {
  const code = securityOpsCode(error);
  if (code && code in REFUSAL_COPY) return REFUSAL_COPY[code];
  if (classifySecurityOpsFailure(error) === 'denied') return SECURITY_OPS_UI_COPY.denied;
  return SECURITY_OPS_UI_COPY.notSaved;
}

/**
 * A failed save (INV-VERIFY-191): a known code is a refusal; no answer, a 408 or
 * a 5xx says nothing about whether it was saved.
 */
export function securityOpsSaveFailureText(error: unknown): string {
  const code = securityOpsCode(error);
  if (!(code && code in REFUSAL_COPY) && isSaveOutcomeUnknown(error)) {
    return 'It is not known whether this was saved. Keep the same details and try again: it is saved only once.';
  }
  return securityOpsRefusalText(error);
}

export function newSecurityOpsIntentId(): string {
  return crypto.randomUUID();
}

/**
 * One intent id for one content (school included): a retry, a step-up resend or
 * an undone edit is the same request. A confirmed save ends it (`forget`), so
 * the same content entered again is a new record.
 */
export function useSecurityOpsIntents() {
  const ids = useRef(new Map<string, string>());
  return useMemo(
    () =>
      Object.assign(
        (content: unknown): string => {
          const key = JSON.stringify(content);
          const id = ids.current.get(key) ?? newSecurityOpsIntentId();
          ids.current.set(key, id);
          return id;
        },
        {
          forget: (content: unknown): void => {
            ids.current.set(JSON.stringify(content), newSecurityOpsIntentId());
          },
        }
      ),
    []
  );
}

export function formatSecurityOpsTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString();
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EVIDENCE_KIND_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
