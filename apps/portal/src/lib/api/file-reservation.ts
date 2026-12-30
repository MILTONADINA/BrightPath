/**
 * Feature 26 FR-012 (BP-FILE-TRANSFER-001): portal client for the
 * server-issued file reservation flow.
 *
 *   1. POST /files/upload-url  -> { intentId, uploadUrl } (one-purpose capability)
 *   2. PUT the bytes to that exact capability
 *   3. POST /files/confirm     -> { intentId, category, entity? } only
 *
 * The client never chooses or sends a bucket path. The signed capability is a
 * local of one call: it is not returned, stored in component state, cached or
 * queued. The result carries only a non-authorizing file id and display
 * metadata; any `path`, `url` or `signedUrl` the server returns is dropped.
 * Uploads are online-only: nothing here is replayed from an offline queue.
 */
import { backendApi } from './backendApi';
import { assertPortalFileUploadsInBuild } from '@/lib/files/portal-upload-gate';

export type ReservationFileCategory = 'avatar' | 'document' | 'assignment' | 'chat_attachment';

export interface FileReservationTarget {
  category: ReservationFileCategory;
  /** Leaf school the file belongs to; omit for tenant-wide content. */
  organizationId?: string;
  entityType?: string;
  entityId?: string;
}

/** What callers may keep: a reference, never authority. */
export interface ReservedFile {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  category: ReservationFileCategory;
}

interface UploadReservation {
  intentId: string;
  uploadUrl: string;
  expiresIn: number;
}

interface ConfirmedFileResponse {
  id: string;
  filename?: string;
  fileName?: string;
  mimeType: string;
  fileSize: number;
  category: ReservationFileCategory;
}

async function reserve(file: File, target: FileReservationTarget): Promise<UploadReservation> {
  const { data } = await backendApi.post<UploadReservation>('/files/upload-url', {
    filename: file.name,
    mimeType: file.type,
    fileSize: file.size,
    category: target.category,
    ...(target.organizationId ? { organizationId: target.organizationId } : {}),
  });
  if (!data?.intentId || !data?.uploadUrl) {
    throw new Error('Upload reservation was incomplete');
  }
  return data;
}

/** PUT bytes to the exact one-purpose capability; no auth header is sent. */
async function putToCapability(uploadUrl: string, file: File, signal?: AbortSignal): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
    signal,
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }
}

async function confirm(intentId: string, target: FileReservationTarget): Promise<ReservedFile> {
  const { data } = await backendApi.post<ConfirmedFileResponse>('/files/confirm', {
    intentId,
    category: target.category,
    ...(target.entityType ? { entityType: target.entityType } : {}),
    ...(target.entityId ? { entityId: target.entityId } : {}),
  });
  return {
    id: data.id,
    fileName: data.fileName ?? data.filename ?? '',
    mimeType: data.mimeType,
    fileSize: data.fileSize,
    category: data.category,
  };
}

/**
 * Upload one file end-to-end through a server-issued reservation. Requires
 * connectivity; an interrupted upload is not resumed or replayed.
 */
export async function uploadThroughReservation(
  file: File,
  target: FileReservationTarget,
  signal?: AbortSignal,
): Promise<ReservedFile> {
  // FR-007 (BP-UX-DRAFT-FILE-001): no bytes leave the portal while the profile gate is closed.
  assertPortalFileUploadsInBuild();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('offline');
  }
  const reservation = await reserve(file, target);
  await putToCapability(reservation.uploadUrl, file, signal);
  return confirm(reservation.intentId, target);
}

/** Backend proxy read path for a file (disabled until a release profile enables it). */
export function fileContentPath(fileId: string): string {
  return `/files/${encodeURIComponent(fileId)}/content`;
}
