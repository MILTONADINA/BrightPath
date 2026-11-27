import { admitUploadOrThrow } from '../common/security-content/upload-disposition.helper';

/**
 * Feature 79 FR-004 for the generic storage proxy (`shared-resources`,
 * `student-photos`).
 *
 * Returns the Content-Type the object is stored and served with: the
 * DETECTED type, or the non-rendering `application/octet-stream` when the
 * label disagrees with the bytes or the content is script-capable markup.
 * Never the client label. An executable (whatever its label), empty content
 * or unrecognised content throws 415 `SECURITY.CONTENT_TYPE.UNSUPPORTED`
 * before any byte reaches storage.
 *
 * The proxy keeps no database row for its objects, so no quarantine/scan
 * lifecycle is persisted here (feature 73 owns FileLifecycleState).
 */
export function admitStorageUpload(file: {
  mimetype: string;
  buffer: Buffer;
}): string {
  return admitUploadOrThrow(file);
}
