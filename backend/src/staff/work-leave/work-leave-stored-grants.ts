import { Injectable } from '@nestjs/common';
import { schoolsWhereCapabilityHeld } from '../../auth/role-grants/school-capability-holding.helper';
import type {
  WorkLeaveCapability,
  WorkLeaveGrantPort,
} from '../../common/capabilities/work-and-leave.capabilities';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 43 D43-GRANTS: work-and-leave authority is the stored named school
 * grant, decided by the one reader (feature 30 FR-072). An id the catalogue
 * does not list is never held. The scope is always the holding schools, never
 * the whole tenant.
 */
@Injectable()
export class StoredWorkLeaveGrantSource implements WorkLeaveGrantPort {
  constructor(private readonly prisma: PrismaService) {}

  async scopeFor(
    tenantId: string,
    actorUserId: string,
    capability: WorkLeaveCapability,
    secondFactorVerified = false,
  ): Promise<ActorOrganizationScope | null> {
    const schools = await schoolsWhereCapabilityHeld(
      tenantId,
      capability,
      actorUserId,
      new Date(),
      this.prisma,
      secondFactorVerified,
    );
    return schools.length
      ? { tenantWide: false, organizationIds: schools }
      : null;
  }
}
