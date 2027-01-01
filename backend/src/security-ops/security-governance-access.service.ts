import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
import {
  SCHOOL_APPROVERS,
  requireNamedApprover,
  type SchoolApproverPort,
  type SchoolRecordFamily,
} from '../common/security-content/governed-record.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  SECURITY_CAPABILITY_GRANTS,
  assertSecurityCapabilityGranted,
  type SecurityCapabilityGrantSource,
} from './security-operations-capability.guard';
import type { SecurityActor } from './security-operations.helper';

/**
 * Who may draft, read and publish a school's governed security records.
 * Drafting needs the module capability; publishing needs a person the school
 * named; reading needs either. Both sources refuse by default.
 */
@Injectable()
export class SecurityGovernanceAccess {
  constructor(
    @Inject(SCHOOL_APPROVERS)
    private readonly approvers: SchoolApproverPort,
    @Optional()
    @Inject(SECURITY_CAPABILITY_GRANTS)
    private readonly grants?: SecurityCapabilityGrantSource,
  ) {}

  async requireCapability(
    actor: SecurityActor,
    capabilities: readonly SecurityOperationsCapability[],
    secondFactor = false,
  ): Promise<void> {
    try {
      await assertSecurityCapabilityGranted(
        this.grants,
        actor.tenantId,
        actor.userId,
        capabilities,
        undefined,
        secondFactor,
      );
    } catch (refusal) {
      // A holder who only lacks the factor is asked for it, not told to get a
      // grant. Nothing is written, so the same intent may be retried.
      if (!secondFactor && (await this.holdsWithFactor(actor, capabilities)))
        throw Object.assign(
          new DomainException(
            ErrorCode.SECURITY_STEP_UP_REQUIRED,
            'Verify with your second factor to continue',
          ),
          { provenNoEffect: true },
        );
      throw refusal;
    }
  }

  private async holdsWithFactor(
    actor: SecurityActor,
    capabilities: readonly SecurityOperationsCapability[],
  ): Promise<boolean> {
    const held =
      (await this.grants?.grantedCapabilities(
        actor.tenantId,
        actor.userId,
        true,
      )) ?? [];
    return capabilities.some((capability) => held.includes(capability));
  }

  async requireReader(
    actor: SecurityActor,
    family: SchoolRecordFamily,
    capabilities: readonly SecurityOperationsCapability[],
  ): Promise<void> {
    const named = await this.approvers.isNamedApprover(
      actor.schoolId,
      family,
      actor.userId,
    );
    if (!named) await this.requireCapability(actor, capabilities);
  }

  requirePublisher(
    actor: SecurityActor,
    family: SchoolRecordFamily,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    return requireNamedApprover(
      this.approvers,
      actor.schoolId,
      family,
      actor.userId,
      tx,
    );
  }
}
