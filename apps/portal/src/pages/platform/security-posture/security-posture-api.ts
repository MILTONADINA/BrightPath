/**
 * Feature 80 (BPB-SECURITY-KEYS-SUPPLY-CHAIN) operator posture: wire types and
 * calls for the platform security posture view.
 *
 * The operations below are not yet generated into @brightpath/shared (no
 * generated operation exists for /security/keys or /security/release-evidence),
 * so they go through the same authenticated `backendApi` instance every portal
 * page uses. The types mirror backend/src/auth/dto/security-keys-supply-chain.dto.ts
 * exactly and must be replaced by the generated projection once it exists.
 *
 * No call, type or field here ever carries key material or a secret value:
 * only key ids and 12-hex fingerprint prefixes.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export const KEY_PURPOSES = [
  'FIELD_ENCRYPTION',
  'BFF_SESSION_CUSTODY',
  'PASSKEY_MATERIAL',
  'CURSOR_SIGNING',
  'TOKEN_SIGNING',
  'AUDIT_CHECKPOINT',
  'BLIND_INDEX',
] as const;
export type KeyPurpose = (typeof KEY_PURPOSES)[number];
export type KeyState = 'ACTIVE' | 'DECRYPT_ONLY' | 'RETIRED';

export const SURFACES = ['backend', 'portal', 'marketing', 'android', 'ios'] as const;
export type Surface = (typeof SURFACES)[number];

/** Every evidence kind the backend may report, in display order. */
export const EVIDENCE_KINDS = ['SCAN', 'PROVENANCE', 'SBOM', 'HEADERS', 'DEPLOYMENT'] as const;
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

export interface KeyVersion {
  purpose: KeyPurpose;
  key_id: string;
  state: KeyState;
  fingerprint_prefix: string;
  created_at: string;
  rotated_at: string | null;
  retire_after: string | null;
  key_version_age_days: number;
}

export interface KeyVersionPage {
  items: KeyVersion[];
  next_cursor: string | null;
}

export type RotationStatus = 'PENDING_APPROVAL' | 'APPLIED' | 'EXPIRED';

export interface KeyRotation {
  id: string;
  purpose: KeyPurpose;
  requested_key_id: string;
  status: RotationStatus;
  requested_at: string;
  approved_at: string | null;
}

export interface EvidenceItem {
  kind: string;
  result: string;
  population_count: number;
  captured_at: string;
}

export interface ReleaseEvidence {
  surface: Surface;
  verified_artifact_digest: string | null;
  tree_hash: string;
  catalogue_digest: string;
  evidence: EvidenceItem[];
  complete: boolean;
}

export interface RotateBody {
  intent_id: string;
  purpose: KeyPurpose;
  requested_key_id: string;
  fingerprint_prefix: string;
}

/** Client mirrors of the DTO validators (backend stays authoritative). */
export const KEY_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const FINGERPRINT_PREFIX_PATTERN = /^[0-9a-f]{12}$/;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Page size for the key-version read (backend maximum is 100). */
export const KEY_PAGE_LIMIT = 100;

/** Registered codes this view discriminates on (never on HTTP status alone). */
export const CODES = {
  capabilityDenied: 'SECURITY.CAPABILITY.DENIED',
  stepUpRequired: 'SECURITY.STEP_UP.REQUIRED',
  selfApproval: 'SECURITY.ROTATION.SELF_APPROVAL',
  rotationExpired: 'SECURITY.ROTATION.EXPIRED',
  keyVersionUnavailable: 'SECURITY.KEY_VERSION.UNAVAILABLE',
  evidenceMissing: 'SECURITY.EVIDENCE.MISSING',
} as const;

/** A failed call carrying the correlation id sent as X-Request-Id. */
export class PostureRequestError extends Error {
  constructor(
    readonly requestId: string,
    readonly code: string | null,
    readonly status: number | null,
    readonly networkLost: boolean,
  ) {
    super(code ?? 'REQUEST_FAILED');
    this.name = 'PostureRequestError';
  }
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

function errorCodeOf(error: unknown): string | null {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope !== 'object' || envelope === null) return null;
  const code = (envelope as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

function toPostureError(error: unknown, requestId: string): PostureRequestError {
  const response = (error as { response?: { status?: number; headers?: Record<string, unknown> } } | null)
    ?.response;
  const echoed = response?.headers?.['x-request-id'];
  return new PostureRequestError(
    typeof echoed === 'string' && echoed ? echoed : requestId,
    errorCodeOf(error),
    typeof response?.status === 'number' ? response.status : null,
    response === undefined,
  );
}

/** Runs one call with a fresh correlation id that the error alert can show. */
export async function withCorrelation<T>(run: (headers: Record<string, string>) => Promise<T>): Promise<T> {
  const requestId = crypto.randomUUID();
  try {
    return await run({ 'X-Request-Id': requestId });
  } catch (error) {
    throw toPostureError(error, requestId);
  }
}

export function fetchKeyVersions(): Promise<KeyVersionPage> {
  return withCorrelation(async (headers) => {
    const response = await backendApi.get<KeyVersionPage>('/security/keys', {
      headers,
      params: { limit: KEY_PAGE_LIMIT },
    });
    return response.data;
  });
}

export function fetchReleaseEvidence(surface: Surface): Promise<ReleaseEvidence> {
  return withCorrelation(async (headers) => {
    const response = await backendApi.get<ReleaseEvidence>('/security/release-evidence', {
      headers,
      params: { surface },
      ownSecondFactorStep: true,
    });
    return response.data;
  });
}

/** Idempotency-Key equals the body intent_id, so a retry cannot add a second request. */
export function requestRotation(body: RotateBody): Promise<KeyRotation> {
  return withCorrelation(async (headers) => {
    const response = await backendApi.post<KeyRotation>('/security/keys/rotate', body, {
      headers: { ...headers, 'Idempotency-Key': body.intent_id },
    });
    return response.data;
  });
}

export function approveRotation(rotationId: string, intentId: string): Promise<KeyRotation> {
  return withCorrelation(async (headers) => {
    const response = await backendApi.post<KeyRotation>(
      `/security/keys/rotations/${encodeURIComponent(rotationId)}/approve`,
      { intent_id: intentId },
      { headers: { ...headers, 'Idempotency-Key': intentId } },
    );
    return response.data;
  });
}

export function asPostureError(error: unknown): PostureRequestError | null {
  return error instanceof PostureRequestError ? error : null;
}

export function isDenied(error: unknown): boolean {
  return asPostureError(error)?.code === CODES.capabilityDenied;
}
