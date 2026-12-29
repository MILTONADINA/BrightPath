/**
 * Storage API Service
 *
 * Handles file uploads, downloads, and management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface UploadOptions {
  maxSize?: number;
  allowedTypes?: string[];
}

// ============================================
// API Functions
// ============================================

// Feature 26 FR-012: the legacy client-path upload (POST /storage/upload) is
// disabled on the backend. Uploads go through the server-issued reservation
// in `@/lib/api/file-reservation` (uploadThroughReservation); a client never
// chooses or persists a bucket path.

export async function deleteFile(_bucket: string, _path: string): Promise<void> {
  // GATED (audit wave C): the backend exposes presigned-URL file management via
  // the /files module (keyed by file UUID), not a generic bucket/path storage
  // proxy — so this legacy /storage/file DELETE 404s. Physical storage cleanup
  // is handled by the backend's garbage-collection job after a file record is
  // soft-deleted, so this best-effort client call is a safe no-op.
  return;
}

export type StorageReference =
  | { reservationId: string; sharedResourceId?: never; fileIndex?: never }
  | { sharedResourceId: string; fileIndex?: number; reservationId?: never };

export async function downloadFile(reference: StorageReference): Promise<Blob> {
  const { data } = await backendApi.get<Blob>('/storage/download', {
    params: reference,
    responseType: 'blob',
  });
  return data;
}

export async function listFiles(
  _bucket: string,
  _path: string
): Promise<Array<{ name: string; id: string }>> {
  // Storage capabilities authorize one resource, never bucket discovery.
  throw new Error('Storage listing is not available. Open files from their authorized business resource.');
}

export async function createSignedUrl(
  reference: StorageReference,
  expiresIn = 300,
  purpose: 'download' | 'view' = 'download'
): Promise<string> {
  const { data } = await backendApi.post<{ signedUrl: string }>('/storage/signed-url', {
    ...reference,
    expiresIn,
    purpose,
  });
  return data.signedUrl;
}
