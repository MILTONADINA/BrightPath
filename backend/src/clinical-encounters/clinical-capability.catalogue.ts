import { UserRole } from '../auth/roles.decorator';

/**
 * Clinical capability catalogue (LB-07, FR-002). Each capability names one
 * action contract; a role label never implies it. The grant list is declared
 * here and read by the controller, so the mapping is reviewable in one place.
 *
 * CLINICAL_POLICY_PUBLISH: publishing a school's consent/assent policy version.
 * Initial mapping: school administrator only. Any further holder is an owner
 * decision and is recorded as an open question, not granted by default here.
 */
export const CLINICAL_CAPABILITY = {
  CLINICAL_POLICY_PUBLISH: 'CLINICAL_POLICY_PUBLISH',
} as const;

export type ClinicalCapability =
  (typeof CLINICAL_CAPABILITY)[keyof typeof CLINICAL_CAPABILITY];

export const CLINICAL_CAPABILITY_ROLES: Readonly<
  Record<ClinicalCapability, readonly (typeof UserRole.ADMIN)[]>
> = {
  CLINICAL_POLICY_PUBLISH: [UserRole.ADMIN],
};
