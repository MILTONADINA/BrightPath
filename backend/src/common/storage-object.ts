import { InternalServerErrorException, Logger } from '@nestjs/common';
import { safeContentType } from './safe-content-type';

/**
 * Structural view of a Supabase storage bucket handle (the object returned by
 * `client.storage.from(bucket)`) — kept minimal so callers avoid a hard
 * @supabase/supabase-js type dependency.
 */
export interface StorageBucket {
  upload(
    path: string,
    body: Buffer,
    opts: { contentType: string; upsert: boolean },
  ): Promise<{ error: { message: string } | null }>;
  getPublicUrl(path: string): { data: { publicUrl: string } };
  createSignedUrl(
    path: string,
    expiresIn: number,
  ): Promise<{ data: { signedUrl: string } | null; error?: unknown }>;
  remove(paths: string[]): Promise<StorageMutationOutcome>;
}

export interface StorageMutationOutcome {
  error: { message?: string } | null;
}

/**
 * Upload bytes to the public `uploads` bucket and return the public URL.
 * The stored Content-Type is ALWAYS sanitised (`safeContentType`) — the bucket
 * is public, so a script-capable type would execute inline (stored XSS).
 */
export async function putStorageObject(
  bucket: StorageBucket,
  path: string,
  file: { buffer: Buffer; mimetype: string },
  logger: Logger,
): Promise<string> {
  const { error } = await bucket.upload(path, file.buffer, {
    contentType: safeContentType(file.mimetype),
    upsert: false,
  });
  if (error) {
    logger.warn(`Storage upload failed for "${path}": ${error.message}`);
    throw new InternalServerErrorException('Failed to store the uploaded file');
  }
  return bucket.getPublicUrl(path).data.publicUrl;
}

/**
 * Run a DB insert that follows a storage upload, compensating on failure: if
 * `insert` throws, delete the just-uploaded object so a failed insert never
 * leaves an orphaned blob in the bucket, then rethrow. A failed cleanup is
 * logged (best-effort), never surfaced in place of the original error.
 */
export async function insertOrCompensate<T>(
  bucket: StorageBucket,
  path: string,
  insert: () => Promise<T>,
  logger: Logger,
): Promise<T> {
  try {
    return await insert();
  } catch (err) {
    try {
      const outcome = await bucket.remove([path]);
      if (!outcome || !('error' in outcome) || outcome.error) {
        const detail = outcome?.error
          ? (outcome.error.message ?? JSON.stringify(outcome.error))
          : 'storage returned no observable result';
        logger.warn(`Orphan-blob cleanup failed for "${path}": ${detail}`);
      }
    } catch (cleanupErr) {
      logger.warn(
        `Orphan-blob cleanup failed for "${path}": ${String(cleanupErr)}`,
      );
    }
    throw err;
  }
}
