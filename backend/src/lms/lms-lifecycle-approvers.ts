import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import type { NamedApproverPort } from './access-grants/access-governance';
import type { NamedLmsApproverPort } from './governance/lms-governance.contract';
import type {
  EvidenceTx,
  LmsEvidenceAuthority,
} from './evidence/lms-evidence-contract';

export { LMS_APPROVER_FAMILIES } from './lms-approver-families';

@Injectable()
export class LmsLifecycleApprovers
  implements NamedApproverPort, NamedLmsApproverPort
{
  constructor(private readonly named: NamedApproverService) {}

  async isNamedApprover(
    schoolId: string,
    // The capability projection is not a school family; it is always refused.
    family: ApproverFamily | 'lms_capability_profile',
    personId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<boolean> {
    // Capability projections belong to release authority, never a school grant.
    if (family === 'lms_capability_profile') return false;
    await this.named.requireNamedApprover(
      schoolId,
      family,
      personId,
      // With a transaction the check reads the database clock itself.
      transaction,
    );
    return true;
  }
}

@Injectable()
export class LmsLifecycleEvidenceAuthority implements LmsEvidenceAuthority {
  constructor(private readonly named: NamedApproverService) {}

  async isNamedApprover(
    schoolId: string,
    family: ApproverFamily,
    personId: string,
    tenantId: string,
    tx: EvidenceTx,
  ): Promise<boolean> {
    await this.named.requireNamedApproverInTransaction(
      tx,
      tenantId,
      schoolId,
      family,
      personId,
    );
    return true;
  }

  /** No new evidence operation is catalogued. A school nomination cannot admit it. */
  isOperationAdmitted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
