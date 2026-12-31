import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { TenancyLifecycleCapability } from '../common/capabilities/tenancy-lifecycle.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import type {
  CommercialPolicyAuthority,
  CommercialPolicyStep,
} from './commercial-policy.port';

/**
 * INV-AUTHZ-564 / J136: the same answer as the commercial-offer routes. The
 * signed operator roster names the person for the capability and a live stored
 * platform grant backs it (feature 30 FR-091, FR-094); a write also needs the
 * platform step-up of the acting session (FR-049). The publisher being another
 * person than the drafter is enforced where the draft is read.
 */
@Injectable()
export class RosterCommercialPolicyAuthority implements CommercialPolicyAuthority {
  constructor(private readonly lifecycle: TenancyLifecycleAuthority) {}

  async assert(
    actorId: string,
    step: CommercialPolicyStep,
    request?: Request,
  ): Promise<void> {
    if (step === 'draft')
      return this.lifecycle.assert(actorId, 'saas.catalog.manage', request);
    if (step === 'publish')
      return this.lifecycle.assert(actorId, 'saas.catalog.approve', request);
    if (!(await this.holds(actorId, 'saas.catalog.manage')))
      await this.lifecycle.assertGranted(actorId, 'saas.catalog.approve');
  }

  private async holds(
    actorId: string,
    capability: TenancyLifecycleCapability,
  ): Promise<boolean> {
    try {
      await this.lifecycle.assertGranted(actorId, capability);
      return true;
    } catch (error) {
      // A failed read is not a refusal (INV-TRUTH-001).
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED
      )
        return false;
      throw error;
    }
  }
}
