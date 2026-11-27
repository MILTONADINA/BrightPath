/**
 * Feature 07 (BPA-CLINICAL) encounter and clinical-read capabilities.
 * Working labels; catalogue_operation_id comes from LB-09.
 */

/**
 * Each capability names one action contract. A role label never implies one
 * (INV-AUTHZ-001): the school's configured clinical authority policy grants
 * them through the ports below. OWNER-GRANT-001 is undecided, so the grant
 * list is empty and every port implementation shipped here denies.
 */
export const CLINICAL_ENCOUNTER_CAPABILITY = {
  ENCOUNTER_CREATE: 'CLINICAL_ENCOUNTER_CREATE',
  ENCOUNTER_LIST: 'CLINICAL_ENCOUNTER_LIST',
  MEDICATION_ORDER_LIST: 'CLINICAL_MEDICATION_ORDER_LIST',
  ENCOUNTER_READ: 'CLINICAL_ENCOUNTER_READ',
  MEDICATION_ORDER_READ: 'CLINICAL_MEDICATION_ORDER_READ',
  CLINICAL_CONTENT_READ: 'CLINICAL_CONTENT_READ',
} as const;

export type ClinicalEncounterCapability =
  (typeof CLINICAL_ENCOUNTER_CAPABILITY)[keyof typeof CLINICAL_ENCOUNTER_CAPABILITY];

/** Deny by default: no role holds any of these until the owner decides. */
export const CLINICAL_ENCOUNTER_CAPABILITY_GRANTS: Readonly<
  Record<ClinicalEncounterCapability, readonly string[]>
> = {
  CLINICAL_ENCOUNTER_CREATE: [],
  CLINICAL_ENCOUNTER_LIST: [],
  CLINICAL_MEDICATION_ORDER_LIST: [],
  CLINICAL_ENCOUNTER_READ: [],
  CLINICAL_MEDICATION_ORDER_READ: [],
  CLINICAL_CONTENT_READ: [],
};
