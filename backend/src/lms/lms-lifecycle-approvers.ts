import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import type {
  AccessFamily,
  NamedApproverPort,
} from './access-grants/access-governance';
import type {
  GovernanceFamily,
  NamedLmsApproverPort,
} from './governance/lms-governance.contract';
import type {
  EvidenceFamily,
  EvidenceTx,
  LmsEvidenceAuthority,
} from './evidence/lms-evidence-contract';

/** Translate closed domain vocabularies to the issuer's canonical families.
 * Never grant a neighbouring family's authority or derive it from a role.
 */
export const LMS_APPROVER_FAMILIES = {
  lms_external_resource_registry: 'lms.external_resources',
  lms_transfer_limits: 'lms.transfer_limits',
  lms_guardian_material: 'lms.guardian_access',
  lms_accommodation: 'lms.accommodations',
  discussion: 'lms.discussion_policy',
  completion: 'lms.completion_evidence',
  measurement: 'lms.measurement_evidence',
  media: 'lms.media_representations',
} as const satisfies Record<string, ApproverFamily>;

@Injectable()
export class LmsLifecycleApprovers
  implements NamedApproverPort, NamedLmsApproverPort
{
  constructor(private readonly named: NamedApproverService) {}

  async isNamedApprover(
    schoolId: string,
    family: AccessFamily | GovernanceFamily,
    personId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<boolean> {
    // Capability projections belong to release authority, never a school grant.
    if (family === 'lms_capability_profile') return false;
    await this.named.requireNamedApprover(
      schoolId,
      LMS_APPROVER_FAMILIES[family],
      personId,
      // No time argument: with a transaction the check reads the clock itself.
      undefined,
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
    family: EvidenceFamily,
    personId: string,
    tenantId: string,
    tx: EvidenceTx,
  ): Promise<boolean> {
    await this.named.requireNamedApproverInTransaction(
      tx,
      tenantId,
      schoolId,
      LMS_APPROVER_FAMILIES[family],
      personId,
    );
    return true;
  }

  /** No new evidence operation is catalogued. A school nomination cannot admit it. */
  isOperationAdmitted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
