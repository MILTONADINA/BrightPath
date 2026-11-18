/**
 * Transcript issuance API (feature 90: FR-014, FR-016..FR-020, US-90.8..US-90.10).
 *
 * Every call goes to the NestJS backend through `backendApi`; nothing here touches
 * Supabase. Effectful calls send the body `intent_id` and the same value as the
 * `Idempotency-Key` header, so a retry of one user action never duplicates the effect.
 * The client never builds, signs or uploads transcript bytes (FR-018): it only asks the
 * server to issue, then reads the server's record and verification state.
 */
import { backendApi } from './backendApi';

export type TranscriptScope = 'interim' | 'final';
export type TranscriptAuthenticity = 'official' | 'unofficial';
export type TranscriptResultState = 'released' | 'pending' | 'appealed' | 'omitted';

/** Closed field catalogue the backend admits for issuance (TRANSCRIPT_FIELD_CATALOGUE). */
export const TRANSCRIPT_FIELD_CATALOGUE = [
  'learner_name',
  'student_number',
  'programme_name',
  'courses',
  'credits_earned',
  'cumulative_gpa',
  'completion_status',
  'issue_date',
] as const;
export type TranscriptField = (typeof TRANSCRIPT_FIELD_CATALOGUE)[number];

/** One row of the staff queue (GET /university/registrar/transcripts, bounded at 100). */
export interface TranscriptQueueRequest {
  id: string;
  student_name: string;
  admission_number: string | null;
  purpose: string | null;
  /** Legacy free-text destination; not an authorized recipient. */
  destination: string | null;
  status: string | null;
  created_at: string | null;
}

interface RawQueueRow {
  id: string;
  purpose?: string | null;
  destination?: string | null;
  status?: string | null;
  created_at?: string | null;
  students?: { first_name?: string | null; last_name?: string | null; admission_number?: string | null } | null;
}

/** Exact-money obligation: amount is a decimal string, never a number or Boolean. */
export interface TranscriptFeeObligation {
  id: string;
  request_id: string;
  amount: string;
  currency: string;
  minor_unit_exponent: number;
  schedule_version: number;
  recorded_at: string;
}

export interface TranscriptSelection {
  id: string;
  request_id: string;
  purpose_code: string;
  recipient_id: string;
  transcript_type: TranscriptAuthenticity;
  selected_at: string;
}

export interface TranscriptLabelRecord {
  id: string;
  request_id: string;
  scope: TranscriptScope;
  authenticity: TranscriptAuthenticity;
  as_of: string | null;
  completeness_rule_satisfied: boolean;
  pending_results: string[];
  appealed_results: string[];
  omitted_results: string[];
  recorded_at: string;
}

export interface TranscriptLabelInput {
  intent_id: string;
  scope: TranscriptScope;
  authenticity: TranscriptAuthenticity;
  as_of: string | null;
  completeness_rule_satisfied: boolean;
  results: { course_code: string; state: TranscriptResultState }[];
}

/** The issuance row the server returns after freezing the source and signing. */
export interface TranscriptIssuance {
  id: string;
  request_id: string;
  issuance_no: number;
  issuer_id: string;
  schema_version: number;
  source_projection_id: string;
  source_content_address: string;
  artifact_digest: string;
  algorithm: string;
  key_version: number;
  transitions: { state: string; at: string }[];
  supersedes: string | null;
  issued_at: string;
  retrieval_expires_at: string;
}

export type IssuerKeyState = 'active' | 'superseded' | 'revoked' | string;

export interface TranscriptIssuanceRecord {
  id: string;
  request_id: string;
  issuance_no: number;
  issuer_id: string;
  schema_version: number;
  issued_at: string;
  artifact_digest: string;
  supersedes: string | null;
  superseded_by: string | null;
  verification: {
    algorithm: string;
    key_version: number;
    key_found: boolean;
    key_state: IssuerKeyState | null;
    digest_matches: boolean;
    signature_valid: boolean;
  };
}

/** A delivery record is a delivery-only claim; the outcome is never client-asserted. */
export interface TranscriptDeliveryRecord {
  id: string;
  request_id: string;
  purpose_code: string;
  recipient_id: string;
  delivered_at: string;
  claim: 'delivery_only';
  outcome_status: 'not_evidenced' | 'evidenced';
}

export interface RetrievalCapability {
  replayed: boolean;
  /** One-time token; null on a replayed mint. Held in memory only, never stored. */
  capability: string | null;
  expires_at: string;
  email_notice?: { subject: string; body: string };
}

export type ReadinessAnswer =
  | { status: 'ready' }
  | { status: 'not_configured'; operation: string; missing: string[] };

const idem = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });
const enc = encodeURIComponent;

export async function fetchTranscriptQueue(): Promise<TranscriptQueueRequest[]> {
  const { data } = await backendApi.get<RawQueueRow[]>('/university/registrar/transcripts');
  return (Array.isArray(data) ? data : []).slice(0, 100).map((row) => ({
    id: row.id,
    student_name:
      [row.students?.first_name, row.students?.last_name].filter(Boolean).join(' ') || 'Learner',
    admission_number: row.students?.admission_number ?? null,
    purpose: row.purpose ?? null,
    destination: row.destination ?? null,
    status: row.status ?? null,
    created_at: row.created_at ?? null,
  }));
}

export async function fetchCurrentFeeObligation(
  requestId: string,
): Promise<TranscriptFeeObligation | null> {
  const { data } = await backendApi.get<TranscriptFeeObligation | null>(
    `/grades/transcript-requests/${enc(requestId)}/fee-obligations/current`,
  );
  return data ?? null;
}

export async function fetchOfficialTranscriptReadiness(issuerId?: string): Promise<ReadinessAnswer> {
  const { data } = await backendApi.get<ReadinessAnswer>(
    '/grades/transcript-readiness/official_transcript',
    { params: issuerId ? { issuer_id: issuerId } : undefined },
  );
  return data;
}

export async function selectTranscriptRequest(
  requestId: string,
  body: { intent_id: string; purpose_code: string; recipient_id: string; transcript_type: TranscriptAuthenticity },
): Promise<TranscriptSelection> {
  const { data } = await backendApi.post<TranscriptSelection>(
    `/grades/transcript-requests/${enc(requestId)}/selection`,
    body,
    idem(body.intent_id),
  );
  return data;
}

export async function recordTranscriptLabels(
  requestId: string,
  body: TranscriptLabelInput,
): Promise<TranscriptLabelRecord> {
  const { data } = await backendApi.post<TranscriptLabelRecord>(
    `/grades/transcript-requests/${enc(requestId)}/labels`,
    body,
    idem(body.intent_id),
  );
  return data;
}

export async function issueTranscript(
  requestId: string,
  body: { intent_id: string; issuer_id: string; requested_fields: TranscriptField[] },
): Promise<TranscriptIssuance> {
  const { data } = await backendApi.post<TranscriptIssuance>(
    `/grades/transcript-requests/${enc(requestId)}/issue`,
    body,
    idem(body.intent_id),
  );
  return data;
}

export async function fetchIssuanceRecord(issuanceId: string): Promise<TranscriptIssuanceRecord> {
  const { data } = await backendApi.get<TranscriptIssuanceRecord>(
    `/grades/transcript-issuances/${enc(issuanceId)}/record`,
  );
  return data;
}

export async function recordTranscriptDelivery(
  requestId: string,
  body: { intent_id: string; purpose_code: string; recipient_id: string; delivered_at: string },
): Promise<TranscriptDeliveryRecord> {
  const { data } = await backendApi.post<TranscriptDeliveryRecord>(
    `/grades/transcript-requests/${enc(requestId)}/deliveries`,
    body,
    idem(body.intent_id),
  );
  return data;
}

export async function mintRetrievalCapability(
  issuanceId: string,
  intentId: string,
): Promise<RetrievalCapability> {
  const { data } = await backendApi.post<RetrievalCapability>(
    `/grades/transcript-issuances/${enc(issuanceId)}/capabilities`,
    { intent_id: intentId },
    idem(intentId),
  );
  return data;
}

/** Downloads the exact issued bytes with the short-lived, object-specific capability. */
export async function downloadIssuedTranscript(issuanceId: string, capability: string): Promise<Blob> {
  const { data } = await backendApi.get<Blob>(
    `/grades/transcript-issuances/${enc(issuanceId)}/download`,
    { responseType: 'blob', headers: { 'X-Transcript-Capability': capability } },
  );
  return data;
}
