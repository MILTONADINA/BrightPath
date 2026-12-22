import type {
  learner_record_publications,
  learner_record_versions,
} from '@prisma/client';

export const versionView = (row: learner_record_versions) => ({
  version_id: row.id,
  record_id: row.record_id,
  school_id: row.organization_id,
  student_id: row.student_id,
  version: row.record_version,
  action: row.action,
});

export const publicationView = (row: learner_record_publications) => ({
  publication_id: row.id,
  version_id: row.version_id,
  published_by: row.published_by,
  published_at: row.published_at,
});
