/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * Storage Service
 * Routes all file operations through the NestJS backend (/api/v1/files).
 * Direct supabase.storage calls are prohibited — the backend owns storage access.
 *
 * Upload flow:
 *   1. POST /files/upload-url  → receive { reservationId, uploadUrl, expiresIn }
 *   2. PUT uploadUrl (raw HTTP, no auth header) → upload the binary to presigned URL
 *   3. POST /files/confirm     → register metadata (QUARANTINED), receive FileResponseDto
 *   4. Business evidence is then attached by the returned opaque file id
 *      (INV-STORAGE-006); see attachWhenReady for the inspection wait.
 *
 * Read flow:
 *   GET /files/:id             → returns FileResponseDto (includes a signedUrl when applicable)
 *
 * Delete flow:
 *   DELETE /files/:id          → soft-delete; storage GC handled by backend job
 */

import { backendApi } from '@/lib/backend-api';

// ── Types mirrored from backend DTOs ────────────────────────────────────────

export type FileCategory = 'avatar' | 'document' | 'assignment' | 'chat_attachment';

export interface UploadUrlResponse {
  /** Opaque reservation id — the only handle the client keeps (INV-STORAGE-005). */
  reservationId: string;
  uploadUrl: string;
  expiresIn: number;
}

/** A confirmed upload. INV-STORAGE-005: the provider path is never sent. */
export interface FileRecord {
  id: string;
  category: FileCategory;
  fileName: string;
  mimeType: string;
  fileSize: number;
  entityType?: string;
  entityId?: string;
  tenantId: string;
  uploadedBy: string | null;
  createdAt: string;
  /** quarantined | scan_pending | usable | rejected — readable only when usable. */
  ingestState?: 'quarantined' | 'scan_pending' | 'usable' | 'rejected';
  signedUrl?: string;
}

// ── Upload helpers ───────────────────────────────────────────────────────────

/**
 * Step 1: Ask the backend to generate a presigned upload URL.
 */
export async function requestUploadUrl(
  file: File,
  category: FileCategory,
): Promise<UploadUrlResponse> {
  const { data } = await backendApi.post<UploadUrlResponse>('/files/upload-url', {
    filename: file.name,
    mimeType: file.type,
    fileSize: file.size,
    category,
  });
  return data;
}

/**
 * Step 2: PUT the file binary directly to the presigned URL (no auth header).
 * This talks directly to the storage provider and must NOT go through backendApi.
 */
export async function putFileToPresignedUrl(
  uploadUrl: string,
  file: File,
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!response.ok) {
    throw new Error(`Presigned PUT failed: ${response.status} ${response.statusText}`);
  }
}

/**
 * Step 3: Confirm the upload with the backend to register metadata. The
 * backend resolves the storage path it chose at reservation time; the client
 * never sees or sends a provider path. The confirmed record is QUARANTINED
 * until the backend inspection promotes it (see FileRecord.ingestState).
 */
export async function confirmUpload(
  reservationId: string,
  category: FileCategory,
  entityType?: string,
  entityId?: string,
): Promise<FileRecord> {
  const { data } = await backendApi.post<FileRecord>('/files/confirm', {
    reservationId,
    category,
    entityType,
    entityId,
  });
  return data;
}

/**
 * Convenience wrapper: upload a file end-to-end (request URL → PUT → confirm).
 * Returns the registered FileRecord on success.
 */
export async function uploadFile(
  file: File,
  category: FileCategory,
  entityType?: string,
  entityId?: string,
): Promise<FileRecord> {
  const { uploadUrl, reservationId } = await requestUploadUrl(file, category);
  await putFileToPresignedUrl(uploadUrl, file);
  return confirmUpload(reservationId, category, entityType, entityId);
}

// ── Read helpers ─────────────────────────────────────────────────────────────

/**
 * Fetch file metadata (and optionally a short-lived signed download URL) by ID.
 */
export async function getFile(id: string): Promise<FileRecord> {
  const { data } = await backendApi.get<FileRecord>(`/files/${id}`);
  return data;
}

// ── Delete helpers ───────────────────────────────────────────────────────────

/**
 * Soft-delete a file record. Storage GC is handled by a backend background job.
 * Only ADMIN / PRINCIPAL / OWNER roles may call this.
 */
export async function deleteFile(id: string): Promise<void> {
  await backendApi.delete(`/files/${id}`);
}

// ── Attach helpers (INV-STORAGE-006) ────────────────────────────────────────

/** Backoff (ms) between attach attempts while the backend inspects the file. */
export const ATTACH_READY_DELAYS_MS: readonly number[] = [1000, 2000, 4000, 8000];

interface ApiErrorLike {
  response?: { status?: number; data?: { error?: { code?: unknown } } };
}

/** True only for the backend's typed "still being inspected" outcome. */
export function isFileNotReadyError(error: unknown): boolean {
  const response = (error as ApiErrorLike | null)?.response;
  return response?.status === 409 && response.data?.error?.code === 'FILE.NOT_READY';
}

/** The upload stayed QUARANTINED for the whole bounded wait. */
export class FileNotReadyError extends Error {
  constructor() {
    super('This file is still being checked for safety. Please try again in a minute.');
    this.name = 'FileNotReadyError';
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Run a business attach (by opaque file id) once the backend inspection made
 * the upload usable. Only FILE.NOT_READY is retried, on a bounded backoff —
 * the attach is idempotent server-side, so a retry can never duplicate the
 * row. FILE.REJECTED, FILE.ALREADY_ATTACHED and every other failure surface
 * immediately.
 */
export async function attachWhenReady<T>(
  attach: () => Promise<T>,
  delays: readonly number[] = ATTACH_READY_DELAYS_MS,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await attach();
    } catch (error) {
      if (!isFileNotReadyError(error)) throw error;
      if (attempt >= delays.length) throw new FileNotReadyError();
      await wait(delays[attempt]);
    }
  }
}
