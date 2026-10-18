/**
 * INV-AUTHZ-031 — a `catalogue_operation_id` is immutable (ADR-007 §1).
 *
 * When a handler, Edge entrypoint, cron, queue job or startup effect is
 * removed or renamed, its identifier is recorded here instead of silently
 * disappearing. Every issued identifier also stays in the append-only ledger
 * `issued-operation-ids.json`. Gate [61] (`--check` and `--write`) fails when a
 * ledger identifier is neither catalogued nor recorded here, when an entry
 * leaves either list relative to HEAD or a committed version, and when a
 * recorded identifier is reused. A profile can therefore never enable a
 * different operation under an old name.
 */
export const RETIRED_OPERATION_IDS: readonly string[] = [
  // Multipart and upload-file writers retired by the D3-FILE lane (INV-STORAGE-006,
  // INV-STORAGE-007): business evidence is now attached by an opaque usable file
  // id through the capability lifecycle. Retired when the lanes were integrated,
  // because the release-authority ledger was issued before those handlers left.
  // 7397087e1 — assignment and submission multipart public-URL writers
  'http.AssignmentFileUploadsController.uploadAssignmentFile',
  'http.AssignmentFileUploadsController.uploadSubmissionFile',
  // ef2491976 — documents upload-file writer
  'http.DocumentsUploadController.uploadFile',
  // 8ab9b08b5 — course-material upload writer
  'http.LmsMaterialsCreateController.uploadFile',
];
