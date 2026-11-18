/**
 * Plain-language text for the typed refusals of the feature 88 staff
 * operations. Text never names a protected record that the viewer could not
 * otherwise see; unknown codes fall back to a generic, non-disclosing line.
 */
import type { StaffApiError } from '@/lib/api/tertiary-staff';

const REFUSALS: Record<string, string> = {
  // Offering publication (FR-016)
  OFFERING_PUBLISH_AUTHORITY_REFUSED: 'Publishing offerings needs the offering-create capability in this school.',
  OFFERING_PUBLISH_SCHOOL_SCOPE_REFUSED: 'Your access does not cover this school.',
  OFFERING_NOT_FOUND: 'No offering with this id is available to you in this school.',
  OFFERING_ALREADY_PUBLISHED: 'This offering already has a publication. Nothing was changed.',
  OFFERING_CATALOGUE_VERSION_STALE: 'The catalogue version changed. Re-read the current version and try again.',
  OFFERING_PROGRAMME_VERSION_STALE: 'The programme version changed. Re-read the current version and try again.',
  OFFERING_PERIOD_VERSION_STALE: 'The academic period version changed. Re-read the current version and try again.',
  OFFERING_PROVIDER_NOT_ADMITTED: 'This delivery provider is not admitted for this school.',
  OFFERING_LECTURER_NOT_QUALIFIED: 'A listed lecturer does not meet the qualification rule.',
  OFFERING_LECTURER_ASSIGNMENT_STALE: 'A listed lecturer assignment is no longer current.',
  OFFERING_LECTURER_WORKLOAD_EXCEEDED: 'A listed lecturer would exceed the effective workload rule.',
  OFFERING_LECTURER_NOT_FOUND: 'A listed lecturer is not a staff member of this school.',
  OFFERING_OVERRIDE_EXCEEDS_SAFETY: 'The capacity override would exceed physical or safety capacity.',
  OFFERING_SLOT_INVALID: 'The meeting slot needs both a start and an end, with the end after the start.',
  OFFERING_PUBLICATION_CHANGED_CONCURRENTLY: 'The offering changed while you were publishing. Re-read and try again.',
  // Lecturer workload (FR-017)
  LECTURER_OR_OFFERING_NOT_FOUND: 'No lecturer or offering with this id is available to you in this school.',
  LECTURER_NOT_CURRENT: 'This lecturer is not a current staff member of this school.',
  LECTURER_ALREADY_ASSIGNED: 'This lecturer already holds this offering.',
  LECTURER_WORKLOAD_LIMIT: 'This assignment would exceed the effective workload rule. An authorised override for the effective rule version is required.',
  LECTURER_ASSIGNMENT_NOT_FOUND: 'No assignment with this id is available to you in this school.',
  LECTURER_ASSIGNMENT_SCHOOL_SCOPE_REFUSED: 'Your access does not cover this school.',
  LECTURER_ASSIGNMENT_CHANGED_CONCURRENTLY: 'Another change to this lecturer landed first. Re-read the workload and try again.',
  LECTURER_WORKLOAD_SCHOOL_SCOPE_REFUSED: 'Workload is not available to you for this school.',
  WORKLOAD_RULE_UNCONFIGURED: 'No workload rule is configured for this school, so nothing can be assigned yet.',
  // Section placement (FR-018)
  SECTION_LEARNER_CHOICE_DENIED: 'This programme uses placement, not learner choice. The configured placement path is unchanged.',
  SECTION_WRONG_AUTHORITY: 'Only the authorised allocator can place learners under this policy.',
  SECTION_WRONG_LEARNER: 'This placement is not available for that learner.',
  SECTION_POLICY_CHANGED: 'The placement policy changed. Re-read the current policy version and try again.',
  SECTION_POLICY_UNCONFIGURED: 'No placement policy is configured for this programme.',
  SECTION_CAPACITY_CHANGED: 'Section capacity changed before commit. Re-read and try again.',
  SECTION_FULL: 'This section is full.',
  SECTION_NOT_FOUND: 'No section with this id is available to you in this school.',
  SECTION_OFFERING_NOT_PUBLISHED: 'The offering is not published yet.',
  SECTION_STUDENT_NOT_FOUND: 'No learner with this id is available to you in this school.',
  SECTION_SCHOOL_SCOPE_REFUSED: 'Your access does not cover this school.',
  SECTION_ALLOCATION_CHANGED_CONCURRENTLY: 'Another placement landed first. Re-read and try again.',
  // Programme / course drafts (FR-019, FR-020)
  STALE_PROGRAMME_BASE: 'A newer version of this programme exists. Re-read it and use its version as the base.',
  PROGRAMME_COMPONENT_UNKNOWN: 'A component course key is not defined in this school.',
  PROGRAMME_COMPONENT_CROSS_LEAF: 'A component belongs to a different school.',
  PROGRAMME_RULE_PROVENANCE_MISSING: 'Every rule needs a provenance reference.',
  PROGRAMME_INTERVAL_INVALID: 'The effective end must not be before the effective start.',
  PROGRAMME_DRAFT_SCHOOL_SCOPE_REFUSED: 'Your access does not cover this school.',
  PROGRAMME_DRAFT_SCHOOL_NOT_FOUND: 'This school is not available to you.',
  PROGRAMME_DRAFT_CHANGED_CONCURRENTLY: 'Another version of this programme landed first. Re-read and try again.',
  STALE_COURSE_BASE: 'A newer version of this course exists. Re-read it and use its version as the base.',
  COURSE_IDENTITY_DUPLICATE: 'This course identity already exists in this school.',
  COURSE_PREREQUISITE_CYCLE: 'These prerequisites would form a cycle. Co-requisites are listed separately.',
  COURSE_REFERENCE_UNKNOWN: 'A referenced course key is not defined in this school.',
  COURSE_REFERENCE_CROSS_LEAF: 'A referenced course belongs to a different school.',
  COURSE_LOAD_UNITS_INVALID: 'Load units must be whole numbers named by the school load policy.',
  COURSE_LOAD_POLICY_UNCONFIGURED: 'No load-unit policy is published for this school.',
  COURSE_LOAD_KIND_NOT_IN_POLICY: 'A load kind is not named by the school load policy.',
  COURSE_DRAFT_SCHOOL_SCOPE_REFUSED: 'Your access does not cover this school.',
  COURSE_DRAFT_SCHOOL_NOT_FOUND: 'This school is not available to you.',
  COURSE_DRAFT_CHANGED_CONCURRENTLY: 'Another version of this course landed first. Re-read and try again.',
  // Catalogue publication (FR-021)
  CATALOGUE_PUBLISHER_AUTHORITY_REFUSED: 'Only a catalogue publisher who did not author the drafts in this manifest may publish it.',
  CATALOGUE_COMPONENT_UNREVIEWED: 'Every item must be reviewed before the closure can publish.',
  CATALOGUE_ITEM_WRONG_LEAF: 'An item belongs to a different school.',
  CATALOGUE_DEPENDENCY_MISSING: 'An item depends on something that is not in the manifest.',
  CATALOGUE_ITEM_DUPLICATE: 'The manifest lists the same item twice.',
  CATALOGUE_ITEM_UNKNOWN: 'An item has no draft in this school.',
  CATALOGUE_PUBLICATION_SCHOOL_SCOPE_REFUSED: 'Your access does not cover this school.',
  CATALOGUE_PUBLICATION_SCHOOL_NOT_FOUND: 'This school is not available to you.',
  CATALOGUE_PUBLICATION_CHANGED_CONCURRENTLY: 'The catalogue changed while you were publishing. Nothing was published. Re-read and try again.',
  // Shared
  INTENT_ID_REUSED: 'This request id was already used for a different change. Submit again to start a new request.',
};

const BY_KIND: Record<StaffApiError['kind'], string> = {
  denied: 'You do not have access to this action here.',
  conflict: 'Something changed before this could be saved. Re-read and try again.',
  invalid: 'Some details were not accepted. Check the form and try again.',
  rate_limited: 'Not submitted. Try again shortly.',
  disabled: 'This operation is not enabled for your school yet.',
  network: 'Not submitted: this needs a connection. Check your connection and try again.',
  unknown: 'Something went wrong. Nothing was confirmed. Try again.',
};

export function refusalText(error: StaffApiError): string {
  if (error.kind === 'rate_limited' && error.retryAfterSeconds) {
    return `Not submitted. Try again in ${error.retryAfterSeconds} seconds.`;
  }
  if (error.kind === 'disabled') return BY_KIND.disabled;
  return REFUSALS[error.code] ?? BY_KIND[error.kind];
}
