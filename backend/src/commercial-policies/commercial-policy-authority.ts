import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import {
  OperatorGrantPriceListAuthority,
  type PriceListCapability,
} from '../platform-pricing/price-list-authority';
import { PrismaService } from '../prisma/prisma.service';
import {
  authorityRequired,
  type CommercialPolicyAuthority,
  type CommercialPolicyStep,
} from './commercial-policy.port';

/**
 * INV-AUTHZ-564 / J136: the same live platform-operator grant read the price
 * list uses (a grant held by a tenant account never counts). The approver being
 * another person than the drafter is enforced where the draft is read.
 */
@Injectable()
export class OperatorGrantCommercialPolicyAuthority implements CommercialPolicyAuthority {
  private readonly grants: OperatorGrantPriceListAuthority;

  constructor(prisma: PrismaService) {
    this.grants = new OperatorGrantPriceListAuthority(prisma);
  }

  async assert(actorId: string, step: CommercialPolicyStep): Promise<void> {
    if (step === 'draft') return this.require(actorId, 'saas.catalog.manage');
    if (step === 'publish')
      return this.require(actorId, 'saas.catalog.approve');
    if (!(await this.holds(actorId, 'saas.catalog.manage')))
      await this.require(actorId, 'saas.catalog.approve');
  }

  private async holds(actorId: string, capability: PriceListCapability) {
    try {
      await this.grants.assert(actorId, capability);
      return true;
    } catch (error) {
      // A failed read is not a refusal (INV-TRUTH-001).
      if (error instanceof DomainException) return false;
      throw error;
    }
  }

  private async require(actorId: string, capability: PriceListCapability) {
    if (!(await this.holds(actorId, capability)))
      throw authorityRequired('capability_not_held', capability);
  }
}
