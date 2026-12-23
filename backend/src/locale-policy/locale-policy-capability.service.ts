import { Injectable } from '@nestjs/common';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type { LocalePolicyCapabilityId } from '../common/capabilities/locale-policy.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Source of locale-policy capabilities (features/feature-24 LG-1 to LG-4,
 * PROVISIONAL): a stored named grant, read by the one school-capability reader.
 * Role labels create no authority, and an id outside the closed catalogue has
 * no holder.
 */
@Injectable()
export class LocalePolicyCapabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The schools of the tenant in which the actor holds the capability.
   * `actorId` is the real signed-in person.
   */
  organizationsWith(
    tenantId: string,
    actorId: string,
    capability: LocalePolicyCapabilityId,
    secondFactorVerified = false,
  ): Promise<string[]> {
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
