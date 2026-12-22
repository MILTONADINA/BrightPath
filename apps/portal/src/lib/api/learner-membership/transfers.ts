/**
 * External transfer saga calls of feature 22 (FR-011, FR-018, FR-019; US-22.6, US-22.7).
 *
 * Thin typed wrapper over the portal client until the generated client carries these
 * operations. Tenant, school and actor are resolved by the server from the session, so no
 * scope id is ever sent. Every mutation carries the caller's `intent_id` (body and
 * `Idempotency-Key`), and the caller reuses that id when it retries after a lost response.
 * Nothing here queues, caches, stores or replays a request, and decoders copy known keys
 * only, so an unexpected wire value (for example a signed URL) is never held.
 */
import { backendApi } from '../backendApi';

export const TRANSFER_PAGE_DEFAULT = 25;
export const TRANSFER_PAGE_MAX = 100;
/** Same opaque-reference grammar as the backend DTO. */
export const TRANSFER_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
export const TRANSFER_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TRANSFER_DISABLED_CODE = 'RELEASE.OPERATION.DISABLED';

export const TRANSFER_DIRECTIONS = ['out', 'in'] as const;
export type TransferDirection = (typeof TRANSFER_DIRECTIONS)[number];
export const TRANSFER_STATES = [
  'requested', 'source_approved', 'source_refused', 'staged', 'reconciliation_open',
  'destination_accepted', 'destination_rejected', 'packet_issued', 'handed_over',
  'source_closed', 'destination_failed', 'completed', 'compensated',
] as const;
export type TransferDecision = 'approve' | 'refuse';
export type TransferHandoverStep = 'effective' | 'destination_enrolled' | 'destination_failed';

export interface TransferSaga {
  id: string;
  direction: TransferDirection;
  /** One of TRANSFER_STATES; kept as text so an unknown state is shown, never guessed. */
  state: string;
  completed: boolean;
  learner_id: string | null;
  counterpart_ref: string;
  created_at: string;
}
export interface TransferStage {
  stage: string;
  outcome: string;
  from_state: string;
  to_state: string;
  created_at: string;
}
export interface TransferSagaDetail extends TransferSaga {
  stages: TransferStage[];
  /** Approved packet field keys as published by the server; null when it publishes none. */
  approved_packet_fields: string[] | null;
}
export interface TransferPage {
  data: TransferSaga[];
  next_cursor: string | null;
  complete: boolean;
}
export interface TransferAdmitResult extends TransferSaga {
  transfer_in_record_id: string | null;
  reconciliation_state: string | null;
}
export interface TransferExportResult extends TransferSaga {
  packet: { fields: string[]; values: Record<string, string | null> | null; expires_at: string };
  irreversible_download_warning: string;
}

export interface TransferOpenBody { direction: TransferDirection; learner_id?: string; counterpart_ref: string }
export interface TransferDecisionBody { decision: TransferDecision; evidence_ref: string }
export interface TransferHandoverBody { step: TransferHandoverStep; evidence_ref: string }
export interface TransferPacketBody { full_name: string; date_of_birth: string; external_learner_ref: string }
export interface TransferAdmitBody { source_ref: string; packet: TransferPacketBody }
export interface TransferExportBody {
  fields: string[];
  recipient_confirmation_ref: string;
  basis_ref: string;
  expires_at: string;
  irreversible_download_acknowledged: true;
}
export interface TransferCompensationBody { evidence_ref: string }
export interface TransferListQuery { limit?: number; cursor?: string; state?: string; direction?: TransferDirection }

export type TransferFailureKind =
  | 'disabled' | 'denied' | 'conflict' | 'not_found' | 'refused'
  | 'unavailable' | 'offline' | 'no_response' | 'error';
export interface TransferFailure {
  kind: TransferFailureKind;
  /** Server code: a support reference, also the only discriminator (never the HTTP status). */
  code: string | null;
  requestId: string | null;
  /** True when the server may have applied the request: retry with the SAME intent id. */
  ambiguous: boolean;
}

/** A 2xx body that does not match the contract; treated as an unconfirmed outcome. */
export class TransferContractError extends Error {
  constructor(field: string) {
    super(`Transfer response is missing or has an invalid ${field}`);
    this.name = 'TransferContractError';
  }
}

export function newTransferIntentId(): string {
  return crypto.randomUUID();
}

const KIND_BY_CODE: Record<string, TransferFailureKind> = {
  [TRANSFER_DISABLED_CODE]: 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'unavailable',
  RELEASE_AUTHORITY_UNAVAILABLE: 'unavailable',
  'PROGRESSION.CAPABILITY.NOT_GRANTED': 'denied',
  FORBIDDEN: 'denied',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': 'denied',
  'TRANSFER.STAGE.NOT_ALLOWED': 'conflict',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'conflict',
  'PROGRESSION.TRANSITION.CONFLICT': 'conflict',
  CONFLICT: 'conflict',
  'PROGRESSION.RESOURCE.NOT_FOUND': 'not_found',
  NOT_FOUND: 'not_found',
  'TRANSFER.RECIPIENT.UNCONFIRMED': 'refused',
  'TRANSFER.PACKET.FIELD_NOT_APPROVED': 'refused',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readHeader(headers: unknown, name: string): string | null {
  if (typeof headers !== 'object' || headers === null) return null;
  const bag = headers as Record<string, unknown> & { get?: unknown };
  const viaGet = typeof bag.get === 'function' ? (bag.get as (key: string) => unknown).call(headers, name) : undefined;
  const raw = viaGet ?? bag[name] ?? bag[name.toLowerCase()];
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

/** Classifies a failed call by the server `code` only; an unknown code is a plain error. */
export function toTransferFailure(error: unknown): TransferFailure {
  if (error instanceof TransferContractError) {
    return { kind: 'error', code: null, requestId: null, ambiguous: true };
  }
  const source = isRecord(error) ? error : {};
  const sent = isRecord(source.config) ? readHeader(source.config.headers, 'X-Request-Id') : null;
  if (!isRecord(source.response)) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return { kind: offline ? 'offline' : 'no_response', code: null, requestId: sent, ambiguous: true };
  }
  const { data, headers, status } = source.response;
  const envelope = isRecord(data) && isRecord(data.error) ? data.error : null;
  const code = envelope && typeof envelope.code === 'string' ? envelope.code : null;
  return {
    kind: (code && KIND_BY_CODE[code]) || 'error',
    code,
    requestId: readHeader(headers, 'X-Request-Id') ?? sent,
    // Retry safety only: a 408 or a 5xx may follow a commit, a coded 4xx refusal never does.
    ambiguous: typeof status !== 'number' || status === 408 || status >= 500,
  };
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new TransferContractError(field);
  return value;
}
function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}
function textList(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? [...(value as string[])] : null;
}

function decodeSaga(value: unknown): TransferSaga {
  if (!isRecord(value)) throw new TransferContractError('saga');
  if (value.direction !== 'out' && value.direction !== 'in') throw new TransferContractError('direction');
  return {
    id: text(value.id, 'id'),
    direction: value.direction,
    state: text(value.state, 'state'),
    completed: value.completed === true,
    learner_id: nullableText(value.learner_id),
    counterpart_ref: text(value.counterpart_ref, 'counterpart_ref'),
    created_at: text(value.created_at, 'created_at'),
  };
}

function decodeStage(value: unknown): TransferStage {
  if (!isRecord(value)) throw new TransferContractError('stage');
  return {
    stage: text(value.stage, 'stage'),
    outcome: text(value.outcome, 'outcome'),
    from_state: text(value.from_state, 'from_state'),
    to_state: text(value.to_state, 'to_state'),
    created_at: text(value.created_at, 'created_at'),
  };
}

function decodeExport(value: unknown): TransferExportResult {
  const saga = decodeSaga(value);
  const packet = isRecord(value) && isRecord(value.packet) ? value.packet : null;
  const fields = packet ? textList(packet.fields) : null;
  if (!packet || !fields) throw new TransferContractError('packet');
  const values: Record<string, string | null> = {};
  const wireValues = isRecord(packet.values) ? packet.values : null;
  // Only the fields the server says it issued are read; any other key is dropped.
  if (wireValues) for (const field of fields) values[field] = nullableText(wireValues[field]);
  return {
    ...saga,
    packet: { fields, values: wireValues ? values : null, expires_at: text(packet.expires_at, 'expires_at') },
    irreversible_download_warning: nullableText((value as Record<string, unknown>).irreversible_download_warning) ?? '',
  };
}

const path = (id?: string, stage?: string) =>
  ['/transfers', ...(id ? [encodeURIComponent(id)] : []), ...(stage ? [stage] : [])].join('/');

/** One user intent: the same `intentId` must be passed again when retrying a lost response. */
async function mutate(url: string, body: object, intentId: string): Promise<unknown> {
  const { data } = await backendApi.post<unknown>(
    url,
    { ...body, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

export async function openTransfer(body: TransferOpenBody, intentId: string): Promise<TransferSaga> {
  const closed: TransferOpenBody = { direction: body.direction, counterpart_ref: body.counterpart_ref };
  if (body.direction === 'out') closed.learner_id = body.learner_id;
  return decodeSaga(await mutate(path(), closed, intentId));
}
export async function recordSourceDecision(id: string, body: TransferDecisionBody, intentId: string): Promise<TransferSaga> {
  return decodeSaga(await mutate(path(id, 'source-decision'), body, intentId));
}
export async function recordDestinationDecision(id: string, body: TransferDecisionBody, intentId: string): Promise<TransferSaga> {
  return decodeSaga(await mutate(path(id, 'destination-decision'), body, intentId));
}
export async function recordHandoverStep(id: string, body: TransferHandoverBody, intentId: string): Promise<TransferSaga> {
  return decodeSaga(await mutate(path(id, 'handover'), body, intentId));
}
/** Sends the minimum packet only; the body is rebuilt so no other property can travel. */
export async function admitTransferIn(id: string, body: TransferAdmitBody, intentId: string): Promise<TransferAdmitResult> {
  const closed: TransferAdmitBody = {
    source_ref: body.source_ref,
    packet: {
      full_name: body.packet.full_name,
      date_of_birth: body.packet.date_of_birth,
      external_learner_ref: body.packet.external_learner_ref,
    },
  };
  const data = await mutate(path(id, 'admit'), closed, intentId);
  const wire = isRecord(data) ? data : {};
  return {
    ...decodeSaga(data),
    transfer_in_record_id: nullableText(wire.transfer_in_record_id),
    reconciliation_state: nullableText(wire.reconciliation_state),
  };
}
export async function issueHandoverPacket(id: string, body: TransferExportBody, intentId: string): Promise<TransferExportResult> {
  return decodeExport(await mutate(path(id, 'export'), body, intentId));
}
export async function compensateTransfer(id: string, body: TransferCompensationBody, intentId: string): Promise<TransferSaga> {
  return decodeSaga(await mutate(path(id, 'compensations'), body, intentId));
}

/** One keyset page (at most 100 rows). The caller asks for the next page; nothing is cached. */
export async function listTransfers(query: TransferListQuery = {}): Promise<TransferPage> {
  const wanted = Number.isInteger(query.limit) ? (query.limit as number) : TRANSFER_PAGE_DEFAULT;
  const params: Record<string, string | number> = { limit: Math.min(Math.max(wanted, 1), TRANSFER_PAGE_MAX) };
  if (query.cursor) params.cursor = query.cursor;
  if (query.state) params.state = query.state;
  if (query.direction) params.direction = query.direction;
  const { data } = await backendApi.get<unknown>(path(), { params });
  if (!isRecord(data) || !Array.isArray(data.data)) throw new TransferContractError('page');
  const next = nullableText(data.next_cursor);
  // Complete only when the server says so and offers no further page.
  return { data: data.data.map(decodeSaga), next_cursor: next, complete: data.complete === true && next === null };
}

export async function getTransfer(id: string): Promise<TransferSagaDetail> {
  const { data } = await backendApi.get<unknown>(path(id));
  const saga = decodeSaga(data);
  const wire = data as Record<string, unknown>;
  if (!Array.isArray(wire.stages)) throw new TransferContractError('stages');
  return { ...saga, stages: wire.stages.map(decodeStage), approved_packet_fields: textList(wire.approved_packet_fields) };
}
