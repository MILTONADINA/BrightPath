import { Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import {
  DefaultLearnerRecordAuthority,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import type { LearnerRecordFamily } from './learner-record.types';

/**
 * FR-012, FR-013: drafting still follows the capability grants; who publishes
 * is answered by the school-named approver grant.
 */
@Injectable()
export class NamedLearnerRecordAuthority implements LearnerRecordAuthorityPort {
  constructor(
    private readonly drafting: DefaultLearnerRecordAuthority,
    private readonly approvers: SchoolNamedApprovers,
    @Optional() private readonly acting?: ActingSchoolCapabilities,
  ) {}

  draftingSchoolId(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
  ): Promise<string | null> {
    // FR-018: no activity capability covers certificates; their own id does.
    if (family === 'student-certificate' && this.acting)
      return this.acting.heldAt(
        tenantId,
        actorUserId,
        'learner.certificate_record.version.draft',
      );
    return this.drafting.draftingSchoolId(tenantId, actorUserId, family);
  }

  isNamedApprover(
    schoolId: string,
    family: LearnerRecordFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.approvers.isNamedApprover(schoolId, family, personId, tx);
  }
}
