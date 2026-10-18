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
  attachWhenReady,
  isFileNotReadyError,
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
 * Upload a course material file through the canonical lifecycle (reserve →
 * PUT → confirm). Returns the opaque file id the material create attaches
 * (INV-STORAGE-006) — never a provider path. The material create may answer
 * FILE.NOT_READY while the backend inspects the bytes; see attachWhenReady.
 */
export async function uploadCourseMaterial(
  _tenantId: string, // tenantId is now enforced server-side; kept for API compat
  file: File,
): Promise<{ fileId: string; fileName: string }> {
  const record = await uploadFile(file, 'document');
  return { fileId: record.id, fileName: record.fileName };
}
