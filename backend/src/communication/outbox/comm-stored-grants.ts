import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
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
      // Only a proof the caller already read; otherwise the reader's own
      // session default decides (INV-AUTHZ-610).
      request.secondFactorVerified === true ? true : undefined,
    );
  }
}
