import type {
  institution_policy_drafts,
  institution_taxonomy_drafts,
} from '@prisma/client';

/** Public projections of the drafts: no intent or digest columns. */
const head = (
  row: institution_policy_drafts | institution_taxonomy_drafts,
) => ({
  id: row.id,
  organization_id: row.organization_id,
  draft_no: row.draft_no,
  base_version_no: row.base_version_no,
  drafted_by: row.drafted_by,
  created_at: row.created_at,
});

export const taxonomyDraftView = (row: institution_taxonomy_drafts) => ({
  ...head(row),
  institution_type: row.institution_type,
  local_label: row.local_label,
});

export const policyDraftView = (row: institution_policy_drafts) => ({
  ...head(row),
  effective_from: row.effective_from,
  effective_to: row.effective_to,
  age_of_majority_years: row.age_of_majority_years,
  minor_requires_guardian: row.minor_requires_guardian,
  adult_guardian_access: row.adult_guardian_access,
  calendar_ref: row.calendar_ref,
  timezone: row.timezone,
  grading_scheme_ref: row.grading_scheme_ref,
  attendance_mode: row.attendance_mode,
  notify_guardian_of_minor_absence: row.notify_guardian_of_minor_absence,
});
