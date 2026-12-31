/** Explicit projections and key predicates for the evidence readers. */
export interface CompletionKey {
  courseId: string;
  moduleId: string;
  learnerId: string;
}
export interface MediaKey {
  materialId: string;
  profileId: string;
}

export const discussionView = (row: {
  id: string;
  version: number;
  appeal_window_days: number | null;
  quarantine_hides_descendants: boolean | null;
}) => ({
  id: row.id,
  version: row.version,
  appealWindowDays: row.appeal_window_days,
  quarantineHidesDescendants: row.quarantine_hides_descendants,
});

export const completionView = (row: {
  id: string;
  evidence_version: number;
  source: string;
  revoked_at: Date | null;
}) => ({
  id: row.id,
  version: row.evidence_version,
  source: row.source,
  revokedAt: row.revoked_at,
});

export const mediaView = (row: {
  id: string;
  version_no: number;
  codec: string;
  container: string;
  byte_size: bigint;
}) => ({
  id: row.id,
  version: row.version_no,
  codec: row.codec,
  container: row.container,
  byteSize: row.byte_size.toString(),
});

/** Only the key columns: a query DTO also carries paging and school fields. */
export const completionWhere = (key: CompletionKey) => ({
  course_id: key.courseId,
  module_id: key.moduleId,
  learner_id: key.learnerId,
});
export const mediaWhere = (key: MediaKey) => ({
  material_id: key.materialId,
  profile_id: key.profileId,
});
