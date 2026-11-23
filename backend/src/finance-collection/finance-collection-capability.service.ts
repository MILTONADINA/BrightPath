import { Injectable } from '@nestjs/common';
import type { FinanceCollectionCapabilityId } from '../common/capabilities/finance-collection.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  FINANCE_COLLECTION_APPROVAL_LIST_A,
  FINANCE_COLLECTION_LIST_A,
} from '../auth/role-grants/role-grant-module-adapters';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';

/** Named handles onto the closed capability ids. */
export const FINANCE_COLLECTION_CAPABILITY = {
  WAIVER_APPLY: 'finance.waiver.apply',
  WAIVER_APPROVE: 'finance.waiver.approve',
  DISPUTE_MANAGE: 'finance.dispute.manage',
  DISPUTE_RESOLVE: 'finance.dispute.resolve',
  ADJUSTMENT_READ: 'finance.adjustment.read',
} as const satisfies Record<string, FinanceCollectionCapabilityId>;

/**
 * Source of finance-collection capabilities, rebound to the role-grant store
 * (OWNER-GRANT-001 Option A). A capability mapped to a list A operation is
 * held in exactly the leaf schools where the actor holds a CURRENT role grant
 * whose closed catalogue entry contains that operation; no role label is read.
 * A transition whose approval is a separate duty resolves through the APPROVE
 * capability of the same list A row instead. Unmapped capabilities (waivers,
 * disputes, credits, provider, refund and due-policy rows; OWNER-FINANCE-001)
 * are held nowhere.
 */
@Injectable()
export class FinanceCollectionCapabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /** The schools of the tenant in which the actor holds the capability. */
  async organizationsWith(
    tenantId: string,
    actorId: string,
    capability: FinanceCollectionCapabilityId,
  ): Promise<string[]> {
    const operation = FINANCE_COLLECTION_LIST_A[capability];
    if (!operation) return [];
    return this.schoolsFor(tenantId, actorId, operation);
  }

  /**
   * The schools where the actor holds the APPROVE duty of a transition whose
   * request is admitted by the same closed capability (a reversal decision).
   * Recording authority alone never answers here, so the approver is never the
   * preparer by capability as well as per record (LB-06-F04).
   */
  async organizationsWithApproval(
    tenantId: string,
    actorId: string,
    capability: FinanceCollectionCapabilityId,
  ): Promise<string[]> {
    const approval = FINANCE_COLLECTION_APPROVAL_LIST_A[capability];
    if (!approval) return [];
    return this.schoolsFor(tenantId, actorId, approval);
  }

  private async schoolsFor(
    tenantId: string,
    actorId: string,
    capability: RoleCapability,
  ): Promise<string[]> {
    return grantSchools(
      await schoolCapabilityGrants(this.prisma, {
        tenantId,
        principalId: actorId,
        capabilities: [capability],
      }),
    );
  }
}
