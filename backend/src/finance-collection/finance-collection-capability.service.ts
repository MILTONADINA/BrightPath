import { Injectable } from '@nestjs/common';
import type { FinanceCollectionCapabilityId } from '../common/capabilities/finance-collection.capabilities';

/** Named handles onto the closed capability ids. */
export const FINANCE_COLLECTION_CAPABILITY = {
  WAIVER_APPLY: 'finance.waiver.apply',
  WAIVER_APPROVE: 'finance.waiver.approve',
  DISPUTE_MANAGE: 'finance.dispute.manage',
  DISPUTE_RESOLVE: 'finance.dispute.resolve',
  ADJUSTMENT_READ: 'finance.adjustment.read',
} as const satisfies Record<string, FinanceCollectionCapabilityId>;

/**
 * Source of finance-collection capabilities. OWNER-GRANT-001 is OPEN and
 * OWNER-FINANCE-001 keeps waivers and disputes disabled in release 1, so this
 * service grants no capability from any source (FR-005: no reachable success
 * path for a row no approved profile names). Tests supply their own stub.
 */
@Injectable()
export class FinanceCollectionCapabilityService {
  /** The schools of the tenant in which the actor holds the capability. */
  organizationsWith(
    _tenantId: string,
    _actorId: string,
    _capability: FinanceCollectionCapabilityId,
  ): Promise<string[]> {
    return Promise.resolve([]);
  }
}
