/**
 * Storage Service
 * Industry-standard abstraction for all Supabase storage operations
 * All pages should use this service instead of direct supabase.storage.* calls
 */

import { supabase } from '@/integrations/supabase/client';

// ========== SIGNED URL ==========
export async function createSignedUrl(bucket: string, path: string, expiresInSeconds: number = 60) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  if (error) throw error;
  return data.signedUrl;
}

// ========== UPLOAD FILE ==========
export async function uploadFile(
  bucket: string,
  path: string,
  file: File | Blob,
  options?: {
    cacheControl?: string;
    contentType?: string;
    upsert?: boolean;
  }
) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, options);

  if (error) throw error;
  return data;
}

// ========== DOWNLOAD FILE ==========
export async function downloadFile(bucket: string, path: string) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .download(path);

  if (error) throw error;
  return data;
}

// ========== DELETE FILE ==========
export async function deleteFile(bucket: string, paths: string[]) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .remove(paths);

  if (error) throw error;
  return data;
}

// ========== LIST FILES ==========
export async function listFiles(bucket: string, path?: string, options?: {
  limit?: number;
  offset?: number;
  sortBy?: { column: string; order: 'asc' | 'desc' };
}) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .list(path, options);

  if (error) throw error;
  return data;
}

// ========== GET PUBLIC URL ==========
export function getPublicUrl(bucket: string, path: string) {
  const { data } = supabase.storage
    .from(bucket)
    .getPublicUrl(path);

  return data.publicUrl;
}

// ========== MOVE/RENAME FILE ==========
export async function moveFile(bucket: string, fromPath: string, toPath: string) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .move(fromPath, toPath);

  if (error) throw error;
  return data;
}

// ========== COPY FILE ==========
export async function copyFile(bucket: string, fromPath: string, toPath: string) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .copy(fromPath, toPath);

  if (error) throw error;
  return data;
}
