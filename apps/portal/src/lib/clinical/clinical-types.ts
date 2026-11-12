/**
 * Clinical wire shapes consumed by the portal (Feature 07).
 *
 * These mirror the backend DTOs in backend/src/clinical-encounters and
 * backend/src/clinical-medication. Every clinical content field is nullable:
 * a missing value means "not recorded", never "none" (FR-012). When the
 * generated `@brightpath/shared` projection for these operations exists,
 * these hand-kept shapes are replaced by it.
 */

export type EncounterStatus = 'observation' | 'discharged' | 'admitted' | 'referred';

export const ENCOUNTER_STATUS_LABELS: Readonly<Record<EncounterStatus, string>> = {
  observation: 'Under observation',
  discharged: 'Discharged',
  admitted: 'Admitted',
  referred: 'Referred',
};

/** One version of an encounter, visible only to the clinical audience. */
export interface ClinicalEncounterVersion {
  version_no: number;
  recorded_by?: string | null;
  recorded_at?: string | null;
  reason?: string | null;
}

/** Clinician projection of an encounter. */
export interface ClinicalEncounter {
  id: string;
  student_id: string;
  learner_name?: string | null;
  version_no: number;
  status?: EncounterStatus | string | null;
  visit_date?: string | null;
  visit_time?: string | null;
  complaint?: string | null;
  diagnosis?: string | null;
  treatment?: string | null;
  notes?: string | null;
  temperature?: number | null;
  weight?: number | null;
  blood_pressure?: string | null;
  referred_to?: string | null;
  return_to_class?: boolean | null;
  attended_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  versions?: ClinicalEncounterVersion[] | null;
  replayed?: boolean;
}

/** Cursor page (spec: keyset pagination, default 25, at most 100). */
export interface ClinicalCursorPage<T> {
  items: T[];
  next_cursor: string | null;
}

export const CLINICAL_PAGE_LIMIT_DEFAULT = 25;
export const CLINICAL_PAGE_LIMIT_MAX = 100;

/** Body of POST /clinical/encounters (intent_id added by the API layer). */
export interface RecordEncounterInput {
  student_id: string;
  complaint: string;
  visit_date: string;
  status: EncounterStatus;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
}

/** Body of POST /clinical/encounters/{id}/corrections (minus intent_id). */
export interface CorrectEncounterInput {
  base_version: number;
  reason: string;
  complaint?: string;
  status?: EncounterStatus;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
}

/** Clinician projection of a medication order version. */
export interface ClinicalMedicationOrder {
  id: string;
  learner_id: string;
  learner_name?: string | null;
  version: number;
  prescriber_id?: string | null;
  medication_ref?: string | null;
  dose_instruction_ref?: string | null;
  safety_review_ref?: string | null;
  status?: string | null;
  /** School-configured check codes the administration must confirm. */
  required_check_codes?: string[] | null;
  administration_count?: number | null;
  created_at?: string | null;
  replayed?: boolean;
}

/**
 * Body of POST /clinical/medication-orders (minus intent_id). There is no dose
 * field: the dose is the prescriber's approved dosing statement, referenced by
 * `dose_instruction_ref`. The software never invents a dosage (FR-003).
 */
export interface RecordMedicationOrderInput {
  learner_id: string;
  medication_ref: string;
  dose_instruction_ref: string;
  safety_review_ref: string;
}

export interface MedicationSafetyCheck {
  check_code: string;
  passed: boolean;
}

/** Body of POST /clinical/medication-orders/{id}/administrations (minus intent_id). */
export interface RecordAdministrationInput {
  learner_id: string;
  order_version: number;
  checks: MedicationSafetyCheck[];
}

export interface ClinicalMedicationAdministration {
  id: string;
  order_id: string;
  order_version: number;
  learner_id?: string;
  administered_at?: string | null;
  replayed?: boolean;
}
