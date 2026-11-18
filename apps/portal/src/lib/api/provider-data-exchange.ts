/**
 * Feature 74 provider data exchange API — NestJS /exchange routes only (no
 * Supabase data calls). Online-only: nothing here is queued or replayed; a
 * mutation carries one intent_id as both the body intent and Idempotency-Key.
 *
 * - GET  /exchange/recipients          verified/pending recipients (no address)
 * - GET  /exchange/submissions         submissions, newest first
 * - GET  /exchange/submissions/:id     receipt chain and typed corrections
 * - POST /exchange/submissions         submit (or a correction: a new submission)
 * - GET  /exchange/export-snapshots    snapshots with snapshot time and completeness
 * - POST /exchange/export-snapshots    purpose-bound snapshot for a verified recipient
 */
import { isAxiosError } from 'axios';
import { backendApi } from './backend-api-client';

export interface ExchangePage<T> {
  items: T[];
  next_cursor: string | null;
}

export interface ExchangeRecipient {
  id: string;
  display_name: string;
  channel: 'email' | 'sftp' | 'api' | 'manual_upload';
  purposes: string[];
  verification_state: 'pending' | 'verified' | 'revoked';
  verified_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export type SubmissionStatus = 'refused' | 'pending' | 'sent' | 'indeterminate';
export type ReceiptKind = 'accepted' | 'rejected' | 'correction_required';

export interface ExchangeCorrection {
  field: string;
  reason: string;
  schemaVersion?: string;
  schema_version?: string;
  internalId?: string;
  code?: string;
}

export interface ExchangeSubmissionSummary {
  id: string;
  connection: string;
  schema_version: string;
  purpose: string;
  status: SubmissionStatus;
  refusal_code: string | null;
  record_count: number;
  accepted_count: number;
  is_partial: boolean;
  corrects_submission_id: string | null;
  created_at: string;
}

export interface ExchangeReceipt {
  id: string;
  kind: ReceiptKind;
  external_reference: string | null;
  corrections: ExchangeCorrection[] | null;
  received_at: string;
  recorded_at: string;
}

export interface ExchangeSubmission extends ExchangeSubmissionSummary {
  intent_id: string;
  corrections: ExchangeCorrection[] | null;
  latest_receipt_kind: ReceiptKind | null;
  receipts: ExchangeReceipt[];
}

export interface ExchangeSubmitRecord {
  internal_id: string;
  record_date: string;
  values: Record<string, unknown>;
}

export interface ExchangeSubmitInput {
  connection: string;
  schema_version: string;
  purpose: string;
  corrects_submission_id?: string;
  records: ExchangeSubmitRecord[];
}

export type ExportDataset = 'students' | 'staff';

export interface ExportSnapshot {
  id: string;
  dataset: ExportDataset;
  purpose: string;
  recipient_id: string;
  columns: string[];
  row_count: number;
  is_partial: boolean;
  partial_reason: string | null;
  completeness_code: string | null;
  expires_at: string;
  acknowledged_at: string;
  /** Snapshot time. */
  created_at: string;
}

export interface CreateExportSnapshotInput {
  dataset: ExportDataset;
  purpose: string;
  recipient_id: string;
  acknowledge_irreversible: boolean;
}

/** A refusal or failure the UI can name in plain language. */
export type ExchangeProblem =
  | { kind: 'denied'; capability: string | null }
  | { kind: 'disabled'; code: string }
  | {
      kind: 'refused';
      code: string;
      message: string;
      corrections: ExchangeCorrection[];
    }
  | { kind: 'offline' }
  | { kind: 'unknown'; message: string };

const DENIED_CODES = new Set(['CAPABILITY_REQUIRED', 'EXPORT.CAPABILITY.REQUIRED']);
const DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Clients discriminate by `code`, never by HTTP status (features/README convention). */
export function toExchangeProblem(error: unknown): ExchangeProblem {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { kind: 'offline' };
  }
  if (!isAxiosError(error)) {
    return { kind: 'unknown', message: 'Something went wrong. Nothing was sent.' };
  }
  if (!error.response) return { kind: 'offline' };
  const body = record(error.response.data);
  const envelope = record(body?.error) ?? body;
  const code = typeof envelope?.code === 'string' ? envelope.code : '';
  const details = record(envelope?.details);
  if (DENIED_CODES.has(code)) {
    const capability = details?.capability;
    return { kind: 'denied', capability: typeof capability === 'string' ? capability : null };
  }
  if (DISABLED_CODES.has(code)) return { kind: 'disabled', code };
  if (code) {
    const corrections = Array.isArray(details?.corrections)
      ? (details?.corrections as ExchangeCorrection[])
      : [];
    const message = typeof envelope?.message === 'string' ? envelope.message : '';
    return { kind: 'refused', code, message, corrections };
  }
  return { kind: 'unknown', message: 'Something went wrong. Nothing was sent.' };
}

const pageParams = (cursor?: string) => (cursor ? { params: { cursor, limit: 25 } } : { params: { limit: 25 } });

export async function listExchangeRecipients(cursor?: string): Promise<ExchangePage<ExchangeRecipient>> {
  const { data } = await backendApi.get<ExchangePage<ExchangeRecipient>>('/exchange/recipients', pageParams(cursor));
  return data;
}

export async function listExchangeSubmissions(cursor?: string): Promise<ExchangePage<ExchangeSubmissionSummary>> {
  const { data } = await backendApi.get<ExchangePage<ExchangeSubmissionSummary>>('/exchange/submissions', pageParams(cursor));
  return data;
}

export async function getExchangeSubmission(id: string): Promise<ExchangeSubmission> {
  const { data } = await backendApi.get<ExchangeSubmission>(`/exchange/submissions/${encodeURIComponent(id)}`);
  return data;
}

export async function listExportSnapshots(cursor?: string): Promise<ExchangePage<ExportSnapshot>> {
  const { data } = await backendApi.get<ExchangePage<ExportSnapshot>>('/exchange/export-snapshots', pageParams(cursor));
  return data;
}

/** `intentId` is created once per user intent so a retry can never disclose twice. */
export async function submitExchange(intentId: string, input: ExchangeSubmitInput): Promise<ExchangeSubmission> {
  const { data } = await backendApi.post<ExchangeSubmission>(
    '/exchange/submissions',
    { intent_id: intentId, ...input },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

export async function createExportSnapshot(intentId: string, input: CreateExportSnapshotInput): Promise<ExportSnapshot> {
  const { data } = await backendApi.post<ExportSnapshot>(
    '/exchange/export-snapshots',
    { intent_id: intentId, ...input },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

/**
 * True only for a sent submission whose LATEST receipt is an acceptance (a
 * later rejection is appended, never edited, and wins).
 */
export function hasSuccessReceipt(s: Pick<ExchangeSubmission, 'status' | 'receipts'>): boolean {
  const latest = s.receipts[s.receipts.length - 1];
  return s.status === 'sent' && latest?.kind === 'accepted';
}
