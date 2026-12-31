import { Injectable } from '@nestjs/common';
import { liveTenantSchoolRoleGrantRead } from '../../auth/role-grants/role-grant.resolver';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../../auth/role-grants/school-capability-schools.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CommCapabilityGrantSource,
  CommCapabilityRequest,
} from './comm-capability-grants';

/**
 * Feature 30 FR-073: communication grants are the stored named school grants,
 * decided by the one reader. A request that names no school is refused; a
 * capability the catalogue does not list is refused by the reader.
 */
@Injectable()
export class StoredCommCapabilityGrants implements CommCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async isGranted(request: CommCapabilityRequest): Promise<boolean> {
    if (!request.organizationId) return false;
    return holdsCapability(
      request.tenantId,
      request.organizationId,
      request.capability,
      request.actorId,
      new Date(),
      this.prisma,
      request.secondFactorVerified === true,
    );
  }

  schoolsGranted(
    request: Omit<CommCapabilityRequest, 'organizationId'>,
  ): Promise<string[]> {
    return schoolsHolding(
      request.tenantId,
      request.actorId,
      request.capability,
      new Date(),
      this.prisma,
      request.secondFactorVerified === true,
    );
  }

  async isGrantApprover(tenantId: string, actorId: string): Promise<boolean> {
    const read = await liveTenantSchoolRoleGrantRead(this.prisma, {
      tenantId,
      principalId: actorId,
      roles: ['school_administrator'],
      now: new Date(),
    });
    return read.rows.length > 0;
  }
}
