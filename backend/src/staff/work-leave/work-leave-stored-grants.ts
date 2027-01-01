import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { schoolsWhereCapabilityHeld } from '../../auth/role-grants/school-capability-holding.helper';
import {
  WORK_LEAVE_CAPABILITIES as CAP,
  type WorkLeaveCapability,
  type WorkLeaveGrantPort,
} from '../../common/capabilities/work-and-leave.capabilities';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';

/** J097: leave is opened; time, terms, assessment and payroll stay closed. */
const OPENED: ReadonlySet<WorkLeaveCapability> = new Set([
  CAP.LEAVE_DECIDE,
  CAP.LEAVE_READ,
]);

/**
 * Feature 43 D43-GRANTS: leave authority is the stored named school grant,
 * decided by the one reader (feature 30 FR-072). The scope is always the
 * holding schools, never the whole tenant. Pass the writing transaction to read
 * the grant again under its lock.
 */
@Injectable()
export class StoredWorkLeaveGrantSource implements WorkLeaveGrantPort {
  constructor(private readonly prisma: PrismaService) {}

  async scopeFor(
    tenantId: string,
    actorUserId: string,
    capability: WorkLeaveCapability,
    tx?: Prisma.TransactionClient,
  ): Promise<ActorOrganizationScope | null> {
    if (!OPENED.has(capability)) return null;
    const schools = await schoolsWhereCapabilityHeld(
      tenantId,
      capability,
      actorUserId,
      new Date(),
      tx ?? this.prisma,
    );
    return schools.length
      ? { tenantWide: false, organizationIds: schools }
      : null;
  }
}
