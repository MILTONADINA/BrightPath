/**
 * Feature 84 admissions lane: wire types and backend calls for the staff
 * screens. Every call goes through the portal's backendApi client to the
 * NestJS tertiary routes; mutations carry Idempotency-Key AND a body intent_id.
 */
import { backendApi } from '@/lib/backend-api';

export const CASE_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'EVIDENCE_REQUESTED',
  'OFFERED',
  'WAITLISTED',
  'REFUSED',
  'OFFER_ACCEPTED',
  'OFFER_DECLINED',
  'EXPIRED',
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const DECISION_OUTCOMES = ['OFFER', 'WAITLIST', 'REQUEST_EVIDENCE', 'REFUSE'] as const;
export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];

export interface AdmissionCaseItem {
  id: string;
  offering_id: string;
  programme_ref: string | null;
  programme_title: string | null;
  applicant_ref: string;
  status: string;
  version: number;
  evidence_status: string;
  reviewer_conflicted: boolean;
  enrolment_id: string | null;
  submitted_at: string;
}

export interface OfferingFacet {
  id: string;
  programme_ref: string;
  title: string;
}

export interface AdmissionCasePage {
  data: AdmissionCaseItem[];
  next_cursor: string | null;
  offerings: OfferingFacet[];
}

export interface PacketEvidence {
  evidence_id: string;
  kind: string;
  sha256: string;
  fields: Record<string, unknown>;
}

export interface ReviewerPacket {
  id: string;
  offering_id: string;
  applicant_ref: string;
  status: string;
  version: number;
  evidence_status: string;
  criteria_version_id: string | null;
  reviewer_conflicted: boolean;
  evidence: PacketEvidence[];
}

export interface OfferVersion {
  decision_id: string;
  offer_version: number;
  notice_ref: string;
  appeal_until: string;
  offer_expires_at: string | null;
  decided_at: string;
}

export interface OfferDetail {
  case_id: string;
  case_status: string;
  current: OfferVersion;
  expired: boolean;
  school_timezone: string;
  server_now: string;
  versions: OfferVersion[];
  responses: { id: string; decision_id: string; response: string; responded_at: string }[];
}

export interface WaitlistPosition {
  id: string;
  offering_id: string;
  case_id: string;
  priority_rank: number;
  policy_version_id: string;
  state: string;
  latest_offer: {
    id: string;
    state: string;
    expires_at: string;
    response_history: { event: string; at: string }[];
  } | null;
}

export interface CaseWaitlist {
  case_id: string;
  positions: WaitlistPosition[];
  school_timezone: string;
  server_now: string;
}

export interface AdmissionIdentifier {
  enrolment_id: string;
  admission_number: string | null;
  format_version: string | null;
  allocated_at: string | null;
}

export interface QueueFilters {
  offeringId: string;
  status: string;
  conflicted: '' | 'true' | 'false';
}

/** Data refresh floor for these screens (low data: never faster than 60 s). */
export const MIN_REFRESH_MS = 60_000;

export const admissionsKeys = {
  all: ['tertiary-admissions'] as const,
  queue: (org: string, filters: QueueFilters, after: string | null) =>
    ['tertiary-admissions', 'queue', org, filters, after] as const,
  packet: (org: string, caseId: string) => ['tertiary-admissions', 'packet', org, caseId] as const,
  offer: (org: string, caseId: string) => ['tertiary-admissions', 'offer', org, caseId] as const,
  waitlist: (org: string, caseId: string) =>
    ['tertiary-admissions', 'waitlist', org, caseId] as const,
  identifier: (org: string, enrolmentId: string) =>
    ['tertiary-admissions', 'identifier', org, enrolmentId] as const,
};

export async function fetchQueue(
  organizationId: string,
  filters: QueueFilters,
  after: string | null,
): Promise<AdmissionCasePage> {
  const params: Record<string, string | number> = { organization_id: organizationId, limit: 25 };
  if (filters.offeringId) params.offering_id = filters.offeringId;
  if (filters.status) params.status = filters.status;
  if (filters.conflicted) params.conflicted = filters.conflicted;
  if (after) params.after = after;
  const response = await backendApi.get<AdmissionCasePage>('/tertiary/admissions/cases', { params });
  return response.data;
}

export async function fetchPacket(organizationId: string, caseId: string): Promise<ReviewerPacket> {
  const response = await backendApi.get<ReviewerPacket>(
    `/tertiary/applications/${encodeURIComponent(caseId)}/packet`,
    { params: { organization_id: organizationId } },
  );
  return response.data;
}

export async function fetchOffer(organizationId: string, caseId: string): Promise<OfferDetail> {
  const response = await backendApi.get<OfferDetail>(
    `/tertiary/admissions/cases/${encodeURIComponent(caseId)}/offer`,
    { params: { organization_id: organizationId } },
  );
  return response.data;
}

export async function fetchCaseWaitlist(
  organizationId: string,
  caseId: string,
): Promise<CaseWaitlist> {
  const response = await backendApi.get<CaseWaitlist>(
    `/tertiary/admissions/cases/${encodeURIComponent(caseId)}/waitlist`,
    { params: { organization_id: organizationId } },
  );
  return response.data;
}

export async function fetchAdmissionIdentifier(
  organizationId: string,
  enrolmentId: string,
): Promise<AdmissionIdentifier> {
  const response = await backendApi.get<AdmissionIdentifier>(
    `/tertiary/admissions/enrolments/${encodeURIComponent(enrolmentId)}/admission-identifier`,
    { params: { organization_id: organizationId } },
  );
  return response.data;
}

export interface DecisionBody {
  organization_id: string;
  intent_id: string;
  base_version: number;
  outcome: DecisionOutcome;
  reason: string;
  criteria_version_id: string;
  reviewed_evidence_ids: string[];
}

export async function recordDecision(caseId: string, body: DecisionBody): Promise<unknown> {
  const response = await backendApi.post(
    `/tertiary/applications/${encodeURIComponent(caseId)}/decisions`,
    body,
    { headers: { 'Idempotency-Key': body.intent_id } },
  );
  return response.data;
}

// ------------------------------------------------------------- error shape

function responseData(error: unknown): unknown {
  return (error as { response?: { data?: unknown } } | null)?.response?.data;
}

/** Backend refusal code from the canonical envelope ({ error: { code } } or { code }). */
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

export function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

/** Denied or opaque-not-found: the screen shows the denied state, never data. */
export function isDenied(error: unknown): boolean {
  const status = httpStatus(error);
  return status === 403 || status === 401;
}

const REFUSAL_COPY: Record<string, string> = {
  'TERTIARY.REVIEWER.CONFLICT_OF_INTEREST':
    'You have a conflict of interest on this application. Another reviewer must decide.',
  'TERTIARY.POLICY.MISSING':
    'The school has not approved the programme criteria yet. No decision can be recorded.',
  'TERTIARY.POLICY.STALE': 'The programme criteria changed. Reload the packet and review again.',
  'TERTIARY.STATE.CONFLICT': 'This application changed since you opened it. Reload and try again.',
  'TERTIARY.DECISION.SCORE_ONLY': 'A score alone cannot decide. Review the evidence and give a reason.',
  'TERTIARY.EVIDENCE.INVALID':
    'The evidence cannot support this outcome. Request evidence instead, with a reason.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This decision was already sent with different details. Reload before trying again.',
};

/** Plain-language message for a refused save; a refusal never reads as success. */
export function refusalMessage(error: unknown): string {
  const code = refusalCode(error);
  if (code !== null && code in REFUSAL_COPY) return REFUSAL_COPY[code];
  if (httpStatus(error) === 403) return 'You do not have permission to do this.';
  return 'The decision was not saved. Nothing changed. Try again.';
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

/** An instant formatted in the school's own timezone (never the browser's). */
export function schoolLocalTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(iso));
}

/** Plain-language remaining time, minute resolution. */
export function remainingText(ms: number): string {
  if (ms <= 0) return 'This offer has expired.';
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts = [
    days ? `${days} day${days === 1 ? '' : 's'}` : '',
    hours ? `${hours} hour${hours === 1 ? '' : 's'}` : '',
    !days && mins ? `${mins} minute${mins === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  return `Offer expires in ${parts.join(' ') || 'less than a minute'}.`;
}
