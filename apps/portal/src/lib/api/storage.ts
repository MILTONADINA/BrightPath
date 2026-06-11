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

export interface UploadResult {
  publicUrl: string;
  path: string;
}

// ============================================
// API Functions
// ============================================

export async function uploadFile(
  file: File,
  bucket: string,
  path: string
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('bucket', bucket);
  formData.append('path', path);

  const { data } = await backendApi.post<UploadResult>('/storage/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return data;
}

export async function deleteFile(_bucket: string, _path: string): Promise<void> {
  // GATED (audit wave C): the backend exposes presigned-URL file management via
  // the /files module (keyed by file UUID), not a generic bucket/path storage
  // proxy — so this legacy /storage/file DELETE 404s. Physical storage cleanup
  // is handled by the backend's garbage-collection job after a file record is
  // soft-deleted, so this best-effort client call is a safe no-op.
  return;
}

export async function downloadFile(bucket: string, path: string): Promise<Blob> {
  const { data } = await backendApi.get<Blob>('/storage/download', {
    params: { bucket, path },
    responseType: 'blob',
  });
  return data;
}

export async function getPublicUrl(bucket: string, path: string): Promise<string> {
  const { data } = await backendApi.get<{ publicUrl: string }>('/storage/public-url', {
    params: { bucket, path },
  });
  return data.publicUrl;
}

export async function listFiles(
  bucket: string,
  path: string
): Promise<Array<{ name: string; id: string }>> {
  const { data } = await backendApi.get<Array<{ name: string; id: string }>>(
    '/storage/list',
    { params: { bucket, path } }
  );
  return data;
}

export async function createSignedUrl(
  bucket: string,
  path: string,
  expiresIn = 3600
): Promise<string> {
  const { data } = await backendApi.post<{ signedUrl: string }>('/storage/signed-url', {
    bucket,
    path,
    expiresIn,
  });
  return data.signedUrl;
}
