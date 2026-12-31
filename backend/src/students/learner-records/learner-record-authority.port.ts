import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
  /**
   * Whether the school named this person to publish this family (FR-013). A
   * write made on the answer passes its transaction.
   */
  isNamedApprover(
    schoolId: string,
    family: LearnerRecordFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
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
 * Drafting follows the activity capability grants (which deny until a grant
 * source is bound). On its own it names nobody as approver; the module binds
 * NamedLearnerRecordAuthority for that.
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
