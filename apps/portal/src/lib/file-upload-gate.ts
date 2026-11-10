/**
 * File-upload profile gate (FR-007, BP-UX-DRAFT-FILE-001, OWNER-FILE-001).
 *
 * FIRST_SCHOOL_PORTAL_V1 enables no file uploads. Until a file profile exists,
 * every client byte-transfer path calls assertFileUploadsEnabled() before any
 * network request, so bytes never leave the browser. The only lawful transfer
 * is a backend-issued, one-purpose Storage capability, and no such capability
 * is enabled in this profile.
 */

export const FILE_UPLOADS_ENABLED = false;

export class FileUploadNotEnabledError extends Error {
  readonly code = 'FILE_UPLOAD_NOT_ENABLED';

  constructor() {
    super('File uploads are not enabled in this release profile.');
    this.name = 'FileUploadNotEnabledError';
  }
}

export function assertFileUploadsEnabled(): void {
  if (!FILE_UPLOADS_ENABLED) {
    throw new FileUploadNotEnabledError();
  }
}
