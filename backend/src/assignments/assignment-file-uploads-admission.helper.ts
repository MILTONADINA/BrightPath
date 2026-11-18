import { admitDetectedUploadOrThrow } from '../common/security-content/upload-disposition.helper';

/**
 * Feature 79 FR-004 for assignment and submission evidence uploads.
 *
 * Runs the shared detected-type admission BEFORE any byte reaches storage and
 * returns a copy of the file whose `mimetype` is the type the object is
 * stored, recorded (`mime_type`) and served with: the DETECTED type, or the
 * non-rendering `application/octet-stream` when the label disagrees or the
 * content is script-capable markup. An executable (whatever its label) throws
 * 415 `SECURITY.CONTENT_TYPE.UNSUPPORTED` and nothing is stored.
 *
 * These tables (`assignment_files`, `submission_files`) carry no lifecycle
 * column yet, so nothing is claimed `quarantined` or `scanned_usable` here;
 * the persisted quarantine/scan state belongs to feature 73.
 */
export function admitAssignmentUpload<
  T extends { mimetype: string; buffer: Buffer },
>(file: T): T {
  const admission = admitDetectedUploadOrThrow(file);
  return { ...file, mimetype: admission.storedMime };
}
