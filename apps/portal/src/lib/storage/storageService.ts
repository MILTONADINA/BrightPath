/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * Storage Service
 * Routes all file operations through the NestJS backend (/api/v1/files).
 * Direct supabase.storage calls are prohibited — the backend owns storage access.
 *
 * Upload flow:
 *   1. POST /files/upload-url  → receive { uploadUrl, path, expiresIn }
 *   2. PUT uploadUrl (raw HTTP, no auth header) → upload the binary to presigned URL
 *   3. POST /files/confirm     → register metadata in DB, receive FileResponseDto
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

export interface FileRecord {
  id: string;
  path: string;
  category: FileCategory;
  fileName: string;
  mimeType: string;
  fileSize: number;
  entityType?: string;
  entityId?: string;
  tenantId: string;
  uploadedBy: string;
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
