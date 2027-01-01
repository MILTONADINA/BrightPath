import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type { LocalePolicyCapabilityId } from '../common/capabilities/locale-policy.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Source of locale-policy capabilities (features/feature-24 LG-1 to LG-5,
 * PROVISIONAL). A role-held act reads the current role grant, as the other
 * first-school routes do; every other act reads a stored named grant through
 * the one school-capability reader. A role label creates no authority.
 */
@Injectable()
export class LocalePolicyCapabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The schools of the tenant in which the actor may do the act.
   * `actorId` is the real signed-in person.
   */
  async organizationsWith(
    tenantId: string,
    actorId: string,
    capability: LocalePolicyCapabilityId,
    secondFactorVerified = false,
    roleHeld?: RoleCapability,
    tx?: Prisma.TransactionClient,
  ): Promise<string[]> {
    if (roleHeld)
      return grantSchools(
        await schoolCapabilityGrants(tx ?? this.prisma, {
          tenantId,
          principalId: actorId,
          capabilities: [roleHeld],
        }),
      );
    return schoolsHolding(
      tenantId,
      actorId,
      capability,
      new Date(),
      this.prisma,
      secondFactorVerified,
    );
  }
}
