/**
 * Assignment/submission attachments as the backend read returns them
 * (INV-STORAGE-006): `url` is a short-lived capability minted per read and
 * null when the file may not be served; the stored provider path is never
 * sent. `ingestState` is usable | quarantined | scan_pending | rejected for a
 * canonical file, legacy-preinspection-unscanned for a stored key with no file record,
 * or unavailable. The two shapes are spelled out separately so diagnostics
 * keep naming the type each surface actually uses.
 */
export type AssignmentFile = {
  id?: string;
  fileId?: string | null;
  name: string;
  url: string | null;
  type: string;
  size: number;
  ingestState?: string;
};

export type SubmissionFile = {
  id?: string;
  fileId?: string | null;
  name: string;
  url: string | null;
  type: string;
  size: number;
  ingestState?: string;
};
