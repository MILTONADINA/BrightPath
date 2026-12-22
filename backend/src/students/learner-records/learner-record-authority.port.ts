import { Inject, Injectable } from '@nestjs/common';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  type ActivityCapabilityGrantPort,
} from '../../activities/activities-capability-grants.port';
import type { ActivityCapability } from '../../common/capabilities/activities.capabilities';
import type { LearnerRecordFamily } from './learner-record.types';

export const LEARNER_RECORD_AUTHORITY = Symbol('LEARNER_RECORD_AUTHORITY');

export interface LearnerRecordAuthorityPort {
  /** The school in which the actor may draft this family, or null. */
  draftingSchoolId(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
  ): Promise<string | null>;
  /** Whether the school named this person to publish this family (FR-013). */
  isNamedApprover(
    schoolId: string,
    family: LearnerRecordFamily,
    personId: string,
  ): Promise<boolean>;
}

/**
 * FR-012: the existing capability that lets a person draft a family. No
 * existing capability covers school certificates, so that family has none.
 */
export const LEARNER_RECORD_DRAFT_CAPABILITY: Readonly<
  Record<LearnerRecordFamily, ActivityCapability | null>
> = {
  'student-achievement': 'activity.result.record',
  'student-certificate': null,
  'sports-team-membership': 'activity.participation.record',
};

/**
 * Default binding: drafting follows the activity capability grants (which deny
 * until a grant source is bound) and nobody is a named approver.
 */
@Injectable()
export class DefaultLearnerRecordAuthority implements LearnerRecordAuthorityPort {
  constructor(
    @Inject(ACTIVITY_CAPABILITY_GRANTS)
    private readonly grants: ActivityCapabilityGrantPort,
  ) {}

  draftingSchoolId(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
  ): Promise<string | null> {
    const capability = LEARNER_RECORD_DRAFT_CAPABILITY[family];
    if (!capability) return Promise.resolve(null);
    return this.grants.grantedOrganizationId(tenantId, actorUserId, capability);
  }

  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
