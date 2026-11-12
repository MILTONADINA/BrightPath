/**
 * Feature 49 (alumni outcomes, international): journey evidence (FR-007 /
 * FR-013 / US-49.4) and international wires (FR-008 / FR-009). Staff only.
 *
 * Wire contract (backend/src/alumni-outcomes/alumni-international.controller.ts):
 *   GET  /alumni/journeys?organization_id&limit&after
 *   POST /alumni/international/wires             (Idempotency-Key + body intent_id)
 *   GET  /alumni/international/wires/:intentId?organization_id
 *
 * Every route sits behind AlumniOutcomesActivationGuard, so a disabled row
 * answers RELEASE.OPERATION.DISABLED (404) before any domain read. A wire
 * initiation is always denied today (WIRE_SETTLEMENT_ENABLED = false) with
 * ALUMNI.WIRE.PREREQUISITE_MISSING and its reasons; the reconciliation read of
 * a prior intent stays available.
 */
import { backendApi } from './backendApi';

export type AlumniJourneyMode = 'CONNECTED_ONLY' | 'SIGNED_CACHE';

export type AlumniReleaseClaim =
  | 'MOBILE_READY'
  | 'NATIVE'
  | 'PWA'
  | 'MPESA_DONATION'
  | 'SMS_REMINDER'
  | 'WHATSAPP_LINK';

export interface AlumniJourneyRow {
  id: string;
  journey: string;
  surface: string;
  declared_mode: string;
  /** Server-selected: an inadmissible cache collapses to CONNECTED_ONLY. */
  effective_mode: AlumniJourneyMode;
  admitted_in_profile: string | null;
  provider_evidence_count: number;
}

export interface AlumniClaimDecision {
  claim: AlumniReleaseClaim;
  supported: boolean;
  reasons: string[];
}

export interface AlumniJourneyPage {
  data: AlumniJourneyRow[];
  claims_on_page: AlumniClaimDecision[];
  next_cursor: string | null;
}

export type AlumniWireAttemptState = 'DENIED' | 'INDETERMINATE' | 'SETTLED' | 'FAILED';

export interface AlumniWireAttempt {
  intent_id: string;
  state: AlumniWireAttemptState;
  denial_reasons: string[];
  reconciliation_ref: string | null;
  reconciliation_open: boolean;
  /** ISO 4217 code of the single currency of this attempt. */
  currency: string;
  /** Exact integer string in minor units of `currency`; never a float. */
  amount_minor: string;
}

export interface AlumniInitiateWireInput {
  organization_id: string;
  intent_id: string;
  country_code: string;
  currency: string;
  account_ref: string;
  amount_minor: string;
  authority_basis?: string[];
}

export const ALUMNI_INTERNATIONAL_CODES = {
  WIRE_PREREQUISITE_MISSING: 'ALUMNI.WIRE.PREREQUISITE_MISSING',
  JOURNEY_NOT_ADMITTED: 'ALUMNI.JOURNEY.NOT_ADMITTED',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  OPERATION_NOT_PERMITTED: 'OPERATION.NOT_PERMITTED',
  RESOURCE_NOT_FOUND: 'RESOURCE.NOT_FOUND',
} as const;

export type AlumniInternationalFailureKind =
  | 'prerequisite_missing'
  | 'journey_not_admitted'
  | 'disabled'
  | 'denied'
  | 'not_found'
  | 'offline'
  | 'error';

export interface AlumniInternationalFailure {
  kind: AlumniInternationalFailureKind;
  code: string | null;
  /** Bounded reason codes from the server (wire denial reasons). */
  reasons: string[];
}

interface Envelope {
  status?: number;
  code: string | null;
  details: Record<string, unknown> | null;
}

function readEnvelope(error: unknown): Envelope | null {
  if (typeof error !== 'object' || error === null) return null;
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (!response) return null;
  const data = response.data as { error?: { code?: unknown; details?: unknown } } | undefined;
  const code = typeof data?.error?.code === 'string' ? data.error.code : null;
  const details =
    typeof data?.error?.details === 'object' && data.error.details !== null
      ? (data.error.details as Record<string, unknown>)
      : null;
  return { status: response.status, code, details };
}

/**
 * Discriminate by the stable envelope code first, HTTP status second. A
 * request that never reached the server is `offline`, never a denial.
 */
export function classifyAlumniInternationalError(error: unknown): AlumniInternationalFailure {
  const envelope = readEnvelope(error);
  if (!envelope) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return { kind: offline ? 'offline' : 'error', code: null, reasons: [] };
  }
  const { code, status, details } = envelope;
  const rawReasons = details?.reasons;
  const reasons = Array.isArray(rawReasons)
    ? rawReasons.filter((r): r is string => typeof r === 'string').slice(0, 20)
    : [];
  const C = ALUMNI_INTERNATIONAL_CODES;
  if (code === C.WIRE_PREREQUISITE_MISSING) return { kind: 'prerequisite_missing', code, reasons };
  if (code === C.JOURNEY_NOT_ADMITTED) return { kind: 'journey_not_admitted', code, reasons };
  if (code === C.OPERATION_DISABLED) return { kind: 'disabled', code, reasons };
  if (code === C.RESOURCE_NOT_FOUND) return { kind: 'not_found', code, reasons };
  if (status === 401 || status === 403) return { kind: 'denied', code, reasons };
  if (status === 404) return { kind: 'not_found', code, reasons };
  return { kind: 'error', code, reasons };
}

export async function listAlumniJourneys(params: {
  organization_id: string;
  limit?: number;
  after?: string;
}): Promise<AlumniJourneyPage> {
  const limit = Math.min(Math.max(params.limit ?? 25, 1), 100);
  const { data } = await backendApi.get<AlumniJourneyPage>('/alumni/journeys', {
    params: { organization_id: params.organization_id, limit, after: params.after },
  });
  return {
    data: Array.isArray(data?.data) ? data.data : [],
    claims_on_page: Array.isArray(data?.claims_on_page) ? data.claims_on_page : [],
    next_cursor: typeof data?.next_cursor === 'string' ? data.next_cursor : null,
  };
}

/**
 * One intent per wire attempt: the same `intent_id` is the Idempotency-Key
 * and the body identity, so a retry replays the recorded outcome instead of
 * creating a new effect. Today the server always denies (prerequisites).
 */
export async function initiateAlumniWire(input: AlumniInitiateWireInput): Promise<AlumniWireAttempt> {
  const { data } = await backendApi.post<AlumniWireAttempt>('/alumni/international/wires', input, {
    headers: { 'Idempotency-Key': input.intent_id },
  });
  return data;
}

/** Reconciliation read of a prior attempt; never creates an effect. */
export async function reconcileAlumniWire(params: {
  organization_id: string;
  intent_id: string;
}): Promise<AlumniWireAttempt> {
  const { data } = await backendApi.get<AlumniWireAttempt>(
    `/alumni/international/wires/${encodeURIComponent(params.intent_id)}`,
    { params: { organization_id: params.organization_id } },
  );
  return data;
}

/** Shape accepted by the server's ParseUUIDPipe (checked before any request). */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
