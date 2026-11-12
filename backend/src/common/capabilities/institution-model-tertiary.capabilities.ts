/**
 * features/feature-62 FR-015..FR-019 (group g4-tertiary-structure-appointments).
 *
 * The capability ids the tertiary structure, office-appointment and
 * registration-preparation operations require. A role label (dean, DVC, VC,
 * registrar, department chair) never grants one of these and neither does an
 * office appointment: a capability-gated operation refuses until a grant source
 * says otherwise. No grant source is decided yet (OWNER-GRANT-001), so the
 * default source denies every request.
 *
 * Professional-registration preparation additionally sits behind its own
 * release-profile row, which stays disabled (decision O-62-5) until a named
 * regulator checklist exists.
 */
export const INSTITUTION_MODEL_TERTIARY_CAPABILITIES = [
  'tertiary.structure.faculty_version.create',
  'tertiary.structure.faculty_version.publish',
  'tertiary.structure.faculty_version.read',
  'tertiary.structure.department_version.create',
  'tertiary.structure.department_version.publish',
  'tertiary.structure.department_version.read',
  'tertiary.office.appointment.record',
  'tertiary.office.appointment.end',
  'tertiary.office.appointment.read',
  'tertiary.registration_preparation.case.create',
  'tertiary.registration_preparation.evidence.bind',
  'tertiary.registration_preparation.readiness.read',
] as const;

export type InstitutionModelTertiaryCapability =
  (typeof INSTITUTION_MODEL_TERTIARY_CAPABILITIES)[number];

/**
 * Release-profile rows for the operations above. None is admitted by
 * FIRST_SCHOOL_PORTAL_V1; the professional-registration row is pinned disabled
 * by O-62-5 and is checked before any domain read.
 */
export const INSTITUTION_MODEL_TERTIARY_PROFILE_ROWS = {
  facultyVersions: 'BP-TERTIARY-FACULTY-VERSION-001',
  departmentVersions: 'BP-TERTIARY-DEPARTMENT-VERSION-001',
  appointments: 'BP-TERTIARY-UNIT-APPOINT-001',
  registrationPreparation: 'BP-PROFESSIONAL-REGISTRATION-PREPARE-001',
} as const;

/** O-62-5 (DECIDED): no named regulator checklist exists, so the row is off. */
export const PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED = false as const;
