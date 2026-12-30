/**
 * BP-ENROLMENT-CREATE-001: the two writes of the enrolment screen. Field sets mirror
 * CreateEnrolmentPrerequisiteDto and CreateEnrolmentMembershipDto exactly
 * (forbidNonWhitelisted). The reads reuse the students and published-cohort wrappers.
 */
import { backendApi } from '@/lib/api/backendApi';
import { learnerOnboardErrorCode } from '@/lib/api/learner-onboard';

export interface PrerequisiteInput {
  organization_id: string;
  learner_id: string;
  prerequisite_kind: string;
  intent_id: string;
}

export interface MembershipInput {
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  effective_from: string;
  prerequisite_record_id: string;
  intent_id: string;
}

export interface Membership {
  id: string;
  status: string;
  effective_from: string;
}

export function newEnrolIntentId(): string {
  return crypto.randomUUID();
}

/** Each write carries its intent in the body and as the Idempotency-Key header. */
const keyed = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export async function authorizePrerequisite(input: PrerequisiteInput): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>('/enrolment-prerequisites', input, keyed(input.intent_id));
  return data;
}

export async function createMembership(input: MembershipInput): Promise<Membership> {
  const { data } = await backendApi.post<Membership>('/enrolment-memberships', input, keyed(input.intent_id));
  return data;
}

/** Status and stable refusal code of a failed call. */
export const failureOf = learnerOnboardErrorCode;

const RELEASE_CODES = [
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE_OPERATION_DISABLED',
];

export function isReleaseRefusal(error: unknown): boolean {
  const { code } = failureOf(error);
  return code !== null && RELEASE_CODES.includes(code);
}
