import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
  ) {}

  draftingSchoolId(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
  ): Promise<string | null> {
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
