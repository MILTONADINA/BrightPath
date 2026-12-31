/**
 * Feature 31 FR-005.b and feature 96 FR-016.a: the refusals of the class and
 * section derived from a cohort. Registered so the year and name a refused
 * publication names survive redaction.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type Row = Pick<
  ErrorRegistryEntry,
  'meaning' | 'message_key' | 'details' | 'retryability' | 'client_transition'
>;

const row = (code: ErrorCode, fields: Row): ErrorRegistryEntry =>
  Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    reconciliation: 'none',
    disclosure: 'safe_fields_only',
    ...fields,
  });

export const COHORT_CLASS_ERROR_ROWS: readonly ErrorRegistryEntry[] =
  Object.freeze([
    row(ErrorCode.ACADEMIC_COHORT_CLASS_NAME_TOO_LONG, {
      meaning: 'The cohort name is longer than a class name can hold',
      message_key: 'error.academic.cohort.class_name_too_long',
      details: ['max_length'],
      retryability: 'after_user_action',
      client_transition: 'show_field_errors',
    }),
    row(ErrorCode.ACADEMIC_COHORT_CLASS_NAME_TAKEN, {
      meaning:
        'A class or section of this name already exists in the academic year',
      message_key: 'error.academic.cohort.class_name_taken',
      details: ['name', 'academic_year'],
      retryability: 'after_user_action',
      client_transition: 'show_field_errors',
    }),
    row(ErrorCode.ACADEMIC_COHORT_GRADE_LEVEL_MISSING, {
      meaning:
        'The level has no active grade level and the cohort already has a class: create the grade level first',
      message_key: 'error.academic.cohort.grade_level_missing',
      details: ['level_code'],
      retryability: 'after_user_action',
      client_transition: 'show_field_errors',
    }),
    row(ErrorCode.CLASS_FROM_COHORT_READ_ONLY, {
      meaning:
        'The class comes from a cohort: only its teacher and room are set here',
      message_key: 'error.academic.class.derived_read_only',
      details: [],
      retryability: 'never',
      client_transition: 'unavailable',
    }),
    row(ErrorCode.CLASS_SECTION_FROM_COHORT_NO_LEGACY_ENROLMENT, {
      meaning:
        'The section comes from a cohort: learners join it by membership only',
      message_key: 'error.academic.class_section.derived_no_legacy_enrolment',
      details: [],
      retryability: 'never',
      client_transition: 'unavailable',
    }),
  ]);
