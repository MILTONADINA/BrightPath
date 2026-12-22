/**
 * BP-ENROLMENT-CREATE-001: the two enrolment writes. Wire shapes mirror
 * CreateEnrolmentPrerequisiteDto, CreateEnrolmentMembershipDto and their views
 * (the generated client publishes operations, not DTO types). The intent id is
 * the body `intent_id` and the `Idempotency-Key` header. Online only.
 */
import { backendApi } from '@/lib/api/backendApi';
import { ENROLMENT_PATHS } from './operations';

export interface PrerequisiteBody {
  organization_id: string;
  learner_id: string;
  prerequisite_kind: string;
  intent_id: string;
}

export interface PrerequisiteRecord {
  id: string;
  organization_id: string;
  learner_id: string;
  prerequisite_kind: string;
  authorized_at: string;
  consumed: boolean;
}

export interface MembershipBody {
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  effective_from: string;
  prerequisite_record_id: string;
  intent_id: string;
}

export interface Membership {
  id: string;
  effective_from: string;
  status: string;
}

const keyed = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export async function authorizePrerequisite(body: PrerequisiteBody): Promise<PrerequisiteRecord> {
  const { data } = await backendApi.post<PrerequisiteRecord>(
    ENROLMENT_PATHS.authorizePrerequisite, body, keyed(body.intent_id),
  );
  return data;
}

export async function createMembership(body: MembershipBody): Promise<Membership> {
  const { data } = await backendApi.post<Membership>(
    ENROLMENT_PATHS.createMembership, body, keyed(body.intent_id),
  );
  return data;
}
