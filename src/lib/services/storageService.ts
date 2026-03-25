/**
 * Storage Service (services layer)
 * Re-exports from the canonical storage service so that existing imports
 * from '@/lib/services/storageService' continue to work without modification.
 *
 * All actual implementation lives in '@/lib/storage/storageService'.
 * Do NOT add new supabase.storage calls here — route through the backend API.
 */

export {
  uploadFile,
  requestUploadUrl,
  putFileToPresignedUrl,
  confirmUpload,
  getFile,
  deleteFile,
  type FileCategory,
  type UploadUrlResponse,
  type FileRecord,
} from '@/lib/storage/storageService';

// ── uploadCourseMaterial: drop-in replacement for UploadMaterialDialog ───────
// Previously called supabase.storage.from('course-materials').upload(...)
// Now routes through the backend presigned-URL flow.

import { uploadFile } from '@/lib/storage/storageService';

/**
 * Upload a course material file via the backend files API.
 * Returns the storage path and the original filename, matching the
 * shape previously returned by the Supabase direct-upload version.
 */
export async function uploadCourseMaterial(
  _tenantId: string, // tenantId is now enforced server-side; kept for API compat
  file: File,
): Promise<{ filePath: string; fileName: string }> {
  const record = await uploadFile(file, 'document', 'course', undefined);
  return { filePath: record.path, fileName: record.fileName };
}
