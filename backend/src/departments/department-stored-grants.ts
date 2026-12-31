import { Injectable } from '@nestjs/common';
import { schoolsWhereCapabilityHeld } from '../auth/role-grants/school-capability-holding.helper';
import type { DepartmentCapability } from '../common/capabilities/department-policy.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import type {
  DepartmentCapabilityGrant,
  DepartmentCapabilityGrantSource,
} from './department-capability.guard';

/** The department capabilities a route asks for; the catalogue decides which. */
const ASKED: readonly DepartmentCapability[] = [
  'department.read',
  'department.manage',
];

/** Feature 30 FR-073: department grants are the stored named school grants. */
@Injectable()
export class StoredDepartmentCapabilityGrants implements DepartmentCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async grantsFor(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly DepartmentCapabilityGrant[]> {
    const grants: DepartmentCapabilityGrant[] = [];
    const now = new Date();
    for (const capability of ASKED) {
      const schools = await schoolsWhereCapabilityHeld(
        tenantId,
        capability,
        actorUserId,
        now,
        this.prisma,
      );
      for (const organization_id of schools)
        grants.push({ capability, organization_id });
    }
    return grants;
  }
}
