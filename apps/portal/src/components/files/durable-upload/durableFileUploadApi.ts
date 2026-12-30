/**
 * Feature 15 (FR-007, FR-011, US-15.3) durable file intake calls.
 *
 * Control traffic goes ONLY through the NestJS backend (`backendApi`):
 *   POST /files/reservations               reserve one bounded transfer
 *   POST /files/reservations/:ref/reacquire fresh capability for the same ref
 *   POST /files/reservations/:ref/confirm   confirm bytes into QUARANTINE
 *
 * The capability returned by reserve/reacquire is a credential (FR-007). It is
 * returned to the caller and must stay in request-lifetime memory: this module
 * never stores, caches, logs or forwards it, and the byte transfer is a bare
 * `fetch` with `credentials: 'omit'` and `cache: 'no-store'` so neither the
 * session cookie nor the browser HTTP cache ever touches it. The client never
 * chooses a bucket, path or URL; the server assigns them (FR-011).
 */
import { backendApi } from '@/lib/api/backendApi';
import { assertPortalFileUploadsInBuild } from '@/lib/files/portal-upload-gate';

/** Opaque, non-authorizing reservation reference (may be kept in memory). */
export type DurableUploadReservationRef = string;

/** Request-lifetime only. Never put this in React state, storage or logs. */
export interface DurableUploadCapability {
  url: string;
  expires_at: string;
}

export interface DurableUploadReservation {
  reservation_ref: DurableUploadReservationRef;
  capability: DurableUploadCapability;
  offset: number;
  expires_at: string;
}

export interface DurableUploadReserveInput {
  purpose: string;
  scope_ref: string;
  expected_bytes: number;
  content_type: string;
  checksum: string;
  intent_id: string;
}

export interface DurableUploadConfirmResult {
  file_id: string;
  state: 'QUARANTINED';
  replayed: boolean;
}

const RESERVATIONS = '/files/reservations';

export async function reserveDurableUpload(
  input: DurableUploadReserveInput,
): Promise<DurableUploadReservation> {
  const { data } = await backendApi.post<DurableUploadReservation>(RESERVATIONS, input);
  return data;
}

export async function reacquireDurableUpload(
  ref: DurableUploadReservationRef,
  offset: number,
  intentId: string,
): Promise<DurableUploadReservation> {
  // FR-016: every mutation carries a body intent_id. Reacquire is never served
  // from the shared response cache (the answer is a fresh credential).
  const { data } = await backendApi.post<DurableUploadReservation>(
    `${RESERVATIONS}/${encodeURIComponent(ref)}/reacquire`,
    { offset, intent_id: intentId },
  );
  return data;
}

export async function confirmDurableUpload(
  ref: DurableUploadReservationRef,
  bytes: number,
  checksum: string,
  intentId: string,
): Promise<DurableUploadConfirmResult> {
  const { data } = await backendApi.post<DurableUploadConfirmResult>(
    `${RESERVATIONS}/${encodeURIComponent(ref)}/confirm`,
    { bytes, checksum, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

/** Raised by the byte transfer; carries no URL so nothing can log it. */
export class DurableUploadTransferError extends Error {
  constructor(readonly status: number | null) {
    super(status === null ? 'File transfer failed' : `File transfer failed (${status})`);
    this.name = 'DurableUploadTransferError';
  }
}

/**
 * PUT the exact bytes to the one-purpose capability. No session credentials,
 * no cache, no redirect following; errors are re-thrown without the URL.
 */
export async function transferDurableUploadBytes(
  capability: DurableUploadCapability,
  file: Blob,
  contentType: string,
): Promise<void> {
  // FR-007 (BP-UX-DRAFT-FILE-001): no bytes leave the portal while the profile gate is closed.
  assertPortalFileUploadsInBuild();
  let response: Response;
  try {
    response = await fetch(capability.url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': contentType, 'x-upsert': 'false' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
  } catch {
    throw new DurableUploadTransferError(null);
  }
  if (!response.ok) throw new DurableUploadTransferError(response.status);
}

/** Lower-case hex SHA-256 of the exact bytes (DTO `checksum`). */
export async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Typed domain error code from the backend envelope, if any. */
export function durableUploadErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const inner = (data as { error?: unknown }).error;
  if (typeof inner === 'object' && inner !== null) {
    const code = (inner as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

/** HTTP status of a backend error, if any. */
export function durableUploadErrorStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  const status = (error as { response?: { status?: unknown } }).response?.status;
  return typeof status === 'number' ? status : null;
}
