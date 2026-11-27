import { Inject, SetMetadata } from '@nestjs/common';

/**
 * Feature-45 operation catalogue (API Requirements table). None is ENABLED in
 * FIRST_SCHOOL_PORTAL_V1 (Release Status; O-45-3 keeps learner mentorship off),
 * so the default enabled set is empty and every route answers the registered
 * RELEASE.OPERATION.DISABLED before any domain read.
 */
export const ALUMNI_DM_OPERATIONS = [
  'ALUMNI_DIRECTORY_SEARCH',
  'ALUMNI_DIRECTORY_COUNT',
  'ALUMNI_DIRECTORY_LOOKUP',
  'ALUMNI_DIRECTORY_EXPORT',
  'MENTORSHIP_OFFER_CREATE',
  'MENTORSHIP_REQUEST_CREATE',
  'MENTORSHIP_PROPOSAL_CREATE',
  'MENTORSHIP_PROPOSAL_LIST',
  'MENTORSHIP_PROPOSAL_REVIEW',
  'MENTORSHIP_CHECK_IN',
  'MENTORSHIP_COMPLAINT',
  'MENTORSHIP_EXIT',
  'MENTORSHIP_INVENTORY_APPROVE',
  'MENTORSHIP_MEASURE_RECORD',
  'MENTORSHIP_PROGRAMME_REPORT',
  'ALUMNI_STORY_DRAFT',
  'ALUMNI_STORY_VERIFY_CLAIM',
  'ALUMNI_STORY_SUBJECT_AUTHORITY',
  'ALUMNI_STORY_PUBLISH',
  'ALUMNI_STORY_WITHDRAW',
] as const;

export type AlumniDmOperationId = (typeof ALUMNI_DM_OPERATIONS)[number];

export const ALUMNI_DM_OPERATION_KEY = 'alumni-dm:operation';
export const ALUMNI_DM_ENABLED_OPERATIONS = Symbol(
  'ALUMNI_DM_ENABLED_OPERATIONS',
);

/** Names the catalogue operation a handler implements. */
export const AlumniDmOperation = (operation: AlumniDmOperationId) =>
  SetMetadata(ALUMNI_DM_OPERATION_KEY, operation);

export const InjectAlumniDmEnabledOperations = () =>
  Inject(ALUMNI_DM_ENABLED_OPERATIONS);

/** Release profile admits none of these operations (fail closed). */
export const DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS: ReadonlySet<AlumniDmOperationId> =
  new Set<AlumniDmOperationId>();
