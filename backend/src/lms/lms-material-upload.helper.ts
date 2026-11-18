import {
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { SupabaseService } from '../supabase/supabase.service';
import { admitUploadOrThrow } from '../common/security-content/upload-disposition.helper';
import {
  LMS_MATERIAL_STORAGE_BUCKET as STORAGE_BUCKET,
  removeMaterialStorageObject,
} from './lms-material-object-delete.helper';

/** 50 MB upload ceiling (DoS guard, matches MULTER_UPLOAD_LIMITS). */
export const MAX_MATERIAL_FILE_BYTES = 50 * 1024 * 1024;

/** Minimal multipart-file shape (avoids a hard @types/multer dependency). */
export interface MaterialUploadFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

/** Storage client as returned by SupabaseService.getClient(). */
export type MaterialUploadClient = ReturnType<SupabaseService['getClient']>;

export function assertMaterialUploadFile(
  file?: MaterialUploadFile,
): asserts file is MaterialUploadFile {
  if (!file?.buffer) throw new BadRequestException('No file provided');
  if (
    file.size > MAX_MATERIAL_FILE_BYTES ||
    file.buffer.length > MAX_MATERIAL_FILE_BYTES
  ) {
    throw new BadRequestException('File exceeds the 50MB limit');
  }
}

export function safeMaterialFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
  return cleaned || 'file';
}

/**
 * Store the bytes under a key this server mints:
 * `${tenantId}/lms-materials/${randomUUID()}-<safe name>` in the `uploads`
 * bucket. The client never chooses the key (INV-STORAGE-003), and the same
 * shape is what removeMaterialStorageObject accepts for purge. The stored
 * Content-Type is the detected type (feature 79 FR-004). Returns the key.
 */
export async function storeMaterialObject(args: {
  client: MaterialUploadClient;
  logger: Logger;
  tenantId: string;
  file: MaterialUploadFile;
}): Promise<string> {
  const { client, logger, tenantId, file } = args;
  // Feature 79 FR-004: admission by DETECTED type runs before any byte is
  // written. An executable (whatever its label) throws 415 and nothing is
  // stored; script-capable markup or a label that disagrees with the bytes is
  // stored as the non-rendering octet-stream (`uploads` is public, so a
  // script-capable type would otherwise render inline: stored XSS). The client
  // label is never the stored type. No lifecycle column exists on
  // course_materials yet; quarantine/scan persistence belongs to feature 73.
  const contentType = admitUploadOrThrow(file);
  const path = `${tenantId}/lms-materials/${randomUUID()}-${safeMaterialFileName(file.originalname)}`;
  const { error } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(path, file.buffer, { contentType, upsert: false });
  if (error) {
    logger.warn(`Storage upload failed for "${path}": ${error.message}`);
    throw new InternalServerErrorException('Failed to store the uploaded file');
  }
  return path;
}

/**
 * Store the optional file (server-minted key), then persist the row through
 * `persist`. If the row write fails, the just-stored object has no pointer, so
 * it is purged best-effort and the original error is rethrown. The row write
 * runs only after the caller's authorization checks, so a refused request
 * uploads nothing.
 */
export async function withStoredMaterialFile<T>(args: {
  client: MaterialUploadClient;
  logger: Logger;
  tenantId: string;
  file?: MaterialUploadFile;
  persist: (storedKey: string | null) => Promise<T>;
}): Promise<T> {
  const { client, logger, tenantId, file, persist } = args;
  const storedKey = file
    ? await storeMaterialObject({ client, logger, tenantId, file })
    : null;
  try {
    return await persist(storedKey);
  } catch (error) {
    if (storedKey !== null) {
      try {
        await removeMaterialStorageObject({
          client,
          logger,
          fileUrl: storedKey,
          tenantId,
          materialId: 'uncommitted',
        });
      } catch {
        // removeMaterialStorageObject already logged MATERIAL_PURGE_FAILED;
        // the caller must see the original write error, not the purge error.
      }
    }
    throw error;
  }
}
