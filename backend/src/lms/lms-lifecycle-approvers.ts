import { ForbiddenException, Inject, Injectable, Logger } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../approver-grants/approver-families';
import {
  NamedApproverService,
  type NamedApproverRequest,
} from '../approver-grants/named-approver.service';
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
  LmsEvidenceAuthority,
} from './evidence/lms-evidence-contract';

/** Names the closed list does not carry yet: the adapter refuses them. */
type UnlistedApproverFamily =
  | 'lms.transfer_limits'
  | 'lms.measurement_evidence'
  | 'lms.media_representations';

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
} as const satisfies Record<string, ApproverFamily | UnlistedApproverFamily>;

/**
 * The school-named answer plus the recovery the LMS callers read. The adapter
 * decides: with a transaction it takes the school lock on it, then reads the
 * database clock. A refusal always throws, because some callers only await.
 */
async function requireLmsApprover(
  named: NamedApproverService,
  schoolId: string,
  family: string,
  personId: string,
  transaction?: Prisma.TransactionClient,
): Promise<void> {
  const decision = await named.decision(
    schoolId,
    family,
    personId,
    transaction,
  );
  if (decision === 'NAMED_APPROVER') return;
  new Logger('NamedApprover').warn(`approval denied: ${decision}`);
  const unnamed = decision === 'APPROVER_NOT_NAMED_YET';
  throw new ForbiddenException({
    code: decision,
    message: unnamed ? 'No approver named yet' : 'Named approver required',
    recovery: {
      action: unnamed ? 'INVITE_AND_NAME_APPROVER' : 'CONTACT_NAMED_APPROVER',
      family,
    },
  });
}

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
    await requireLmsApprover(
      this.named,
      schoolId,
      LMS_APPROVER_FAMILIES[family],
      personId,
      transaction,
    );
    return true;
  }
}

@Injectable()
export class LmsLifecycleEvidenceAuthority implements LmsEvidenceAuthority {
  constructor(
    private readonly named: NamedApproverService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {}

  async isNamedApprover(
    schoolId: string,
    family: EvidenceFamily,
    personId: string,
    tenantId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    // The adapter takes the tenant from the request; a different claimed tenant
    // is refused before anything is locked or read.
    if (tenantId !== this.request.user?.tenant_id) {
      new Logger('NamedApprover').warn('approval denied: tenant mismatch');
      throw new ForbiddenException({ code: 'APPROVER_NOT_NAMED' });
    }
    await requireLmsApprover(
      this.named,
      schoolId,
      LMS_APPROVER_FAMILIES[family],
      personId,
      tx,
    );
    return true;
  }

  /** No new evidence operation is catalogued. A school nomination cannot admit it. */
  isOperationAdmitted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
