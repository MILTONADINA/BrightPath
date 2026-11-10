import type {
  SubjectVersionRef,
  SubjectVersionStatus,
} from './academic-subject-version.helper';

/** Message for a code already active in the school (409, BP-ACADEMIC-SUBJECT-AC-001). */
export const SUBJECT_CODE_TAKEN =
  'Subject code is already in use in this school';

export const SUBJECT_SELECT = {
  id: true,
  organization_id: true,
  needs_school_assignment: true,
  name: true,
  code: true,
  code_normalized: true,
  description: true,
  category: true,
  curriculum_version: true,
  status: true,
  version: true,
  prior_version_id: true,
  is_active: true,
  created_at: true,
} as const;

export const quarantineSelect = {
  id: true,
  name: true,
  code: true,
  status: true,
  created_at: true,
} as const;

export interface SubjectRow {
  id: string;
  organization_id: string | null;
  needs_school_assignment: boolean;
  name: string;
  code: string;
  code_normalized: string;
  description: string | null;
  category: string | null;
  curriculum_version: string | null;
  status: string;
  version: number;
  prior_version_id: string | null;
  is_active: boolean;
  created_at: Date;
}

function statusOf(value: string): SubjectVersionStatus {
  if (value === 'active' || value === 'superseded' || value === 'archived') {
    return value;
  }
  throw new Error('subject status outside the database check constraint');
}

/**
 * Adapts a stored row for the pure policy helpers. Only school-scoped rows reach
 * this adapter; a quarantined row has no school and fails loudly rather than
 * being compared as if it belonged to one.
 */
export function toSubjectRef(row: SubjectRow): SubjectVersionRef {
  if (!row.organization_id) {
    throw new Error('school-scoped subject expected');
  }
  return {
    id: row.id,
    organization_id: row.organization_id,
    code: row.code,
    name: row.name,
    curriculum_version: row.curriculum_version,
    status: statusOf(row.status),
    version: row.version,
  };
}

/** Public shape: never includes the stored intent digest or internal flags. */
export function subjectView(row: SubjectRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    name: row.name,
    code: row.code,
    description: row.description,
    category: row.category,
    curriculum_version: row.curriculum_version,
    status: row.status,
    version: row.version,
    prior_version_id: row.prior_version_id,
    created_at: row.created_at,
  };
}
