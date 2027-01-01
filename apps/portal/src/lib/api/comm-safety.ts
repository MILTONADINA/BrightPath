/**
 * features/feature-09 (US-09.1 to US-09.4). Shared client helpers for the
 * communication-safety screens: error-code extraction, idempotent mutations,
 * the communication capability projection, and the participant report and
 * block operations. Every call goes through the NestJS backend (backendApi);
 * nothing here talks to Supabase.
 */

import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from './backendApi';

/** The communication capability ids the backend defines (FR-024). */
export type CommCapability =
  | 'communication.block'
  | 'communication.report'
  | 'communication.preference.set'
  | 'communication.outbox.read'
  | 'communication.moderation.view'
  | 'communication.moderation.triage'
  | 'communication.moderation.decide'
  | 'communication.moderation.appeal.resolve'
  | 'communication.moderation.restrict'
  | 'communication.moderation.restore'
  | 'communication.emergency.initiate'
  | 'communication.emergency.confirm'
  | 'communication.emergency.exception'
  | 'communication.emergency.escalate'
  | 'communication.emergency.cancel'
  | 'communication.emergency.close';

/** Codes the screens treat as "you may not do this" (denied state). */
export const DENIED_CODES: ReadonlySet<string> = new Set([
  'COMM_CAPABILITY_NOT_GRANTED',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_OPERATION_DISABLED',
  'FORBIDDEN',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED',
]);

/** Codes meaning the release authority is unavailable (not a denial). */
export const UNAVAILABLE_CODES: ReadonlySet<string> = new Set([
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

/**
 * Reads the stable error code from a backend failure. Clients discriminate by
 * code, never by HTTP status (features README, convention 5). Returns null when
 * no code is present (for example a network failure).
 */
export function errorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  const nested = record.error;
  if (typeof nested === 'object' && nested !== null) {
    const inner = nested as Record<string, unknown>;
    if (typeof inner.code === 'string') return inner.code;
    if (typeof inner.message === 'string' && isCodeShaped(inner.message)) {
      return inner.message;
    }
  }
  if (typeof record.code === 'string') return record.code;
  if (typeof record.message === 'string' && isCodeShaped(record.message)) {
    return record.message;
  }
  return null;
}

function isCodeShaped(value: string): boolean {
  return /^[A-Z][A-Z0-9_.]+$/.test(value);
}

/** True when the failure is a network failure with no backend answer. */
export function isNetworkFailure(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  return !(error as { response?: unknown }).response;
}

export function isDenied(error: unknown): boolean {
  const code = errorCode(error);
  return code !== null && DENIED_CODES.has(code);
}

/** A new intent id for one user intent; reused on retry of the same intent. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

/**
 * Sends one effectful mutation with the Idempotency-Key header bound to the
 * body intent_id, so a retry of the same intent never doubles the effect.
 */
export async function idempotentPost<T>(
  path: string,
  body: { intent_id: string } & Record<string, unknown>,
): Promise<T> {
  const { data } = await backendApi.post<T>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return data;
}

/** PATCH counterpart of {@link idempotentPost}: same intent_id / Idempotency-Key binding. */
export async function idempotentPatch<T>(
  path: string,
  body: { intent_id: string } & Record<string, unknown>,
): Promise<T> {
  const { data } = await backendApi.patch<T>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return data;
}

export interface CommCapabilityProjection {
  /** What the server would grant now at the named school. */
  capabilities: ReadonlySet<CommCapability>;
  /** What the server could not answer: neither held nor refused. */
  undetermined: ReadonlySet<CommCapability>;
}

/**
 * FR-027: the caller's communication authority as the server reads it from the
 * stored grants. Each operation still decides for itself. An answer of another
 * shape is a failure, never "no capability".
 */
export async function fetchCommCapabilities(
  organizationId: string | null,
): Promise<CommCapabilityProjection> {
  const { data } = await backendApi.get<{
    capabilities?: unknown;
    undetermined?: unknown;
  }>(
    API_OPERATIONS.CommSafetyCapabilitiesController_read.path.replace(/^\/api\/v1/, ''),
    organizationId ? { params: { organization_id: organizationId } } : undefined,
  );
  const list = (value: unknown) => {
    if (!Array.isArray(value)) throw new Error('Communication access could not be checked.');
    return new Set(value as CommCapability[]);
  };
  return {
    capabilities: list(data?.capabilities),
    undetermined: list(data?.undetermined ?? []),
  };
}

// ---------------------------------------------------------------------------
// US-09.1: participant report and block
// ---------------------------------------------------------------------------

export const REPORT_PURPOSES = ['abuse', 'safeguarding'] as const;
export type ReportPurpose = (typeof REPORT_PURPOSES)[number];

export const REPORT_REASONS = [
  'harassment',
  'threat',
  'sexual_content',
  'safeguarding_concern',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_NOTE_MAX = 280;

export interface MessageReport {
  id: string;
  conversation_id: string;
  message_id: string;
  purpose: string;
  reason_code: string;
  status: string;
  created_at: string;
}

export interface ReportMessageInput {
  intent_id: string;
  conversation_id: string;
  message_id: string;
  purpose: ReportPurpose;
  reason_code: ReportReason;
}

/**
 * POST /communication/message-reports. The backend DTO has no note field yet
 * (forbidNonWhitelisted would refuse one), so the 280-character note is not sent
 * until the backend accepts it (open question in notes.md).
 */
export function reportMessage(input: ReportMessageInput): Promise<MessageReport> {
  return idempotentPost<MessageReport>('/communication/message-reports', {
    ...input,
  });
}

export interface UserBlock {
  id: string;
  blocker_id: string;
  blockee_id: string;
  state: 'active' | 'lifted' | string;
  version: number;
  updated_at?: string;
}

/** POST /communication/user-blocks: the caller blocks one other user. */
export function blockUser(input: {
  intent_id: string;
  blockee_id: string;
}): Promise<UserBlock> {
  return idempotentPost<UserBlock>('/communication/user-blocks', { ...input });
}

/**
 * PATCH /communication/user-blocks/:id: lift the caller's own block (CAS). One
 * intent_id per lift (FR-026); a retry of the same lift reuses it and replays.
 */
export function liftUserBlock(
  blockId: string,
  baseVersion: number,
  intentId: string,
): Promise<UserBlock> {
  return idempotentPatch<UserBlock>(`/communication/user-blocks/${blockId}`, {
    intent_id: intentId,
    base_version: baseVersion,
  });
}
