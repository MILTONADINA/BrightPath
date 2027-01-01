import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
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

  async isGranted(
    request: CommCapabilityRequest,
    within?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!request.organizationId) return false;
    // Inside a write the factor is read again; elsewhere it is the request's own.
    const proven = within
      ? (
          await loadSessionAssurance(
            within,
            request.actorId,
            request.sessionId ?? null,
          )
        ).elevation !== null
      : undefined;
    return holdsCapability(
      request.tenantId,
      request.organizationId,
      request.capability,
      request.actorId,
      new Date(),
      within ?? this.prisma,
      // Outside a write, only a proof the caller already read; otherwise the
      // reader's own session default decides (INV-AUTHZ-610).
      within ? proven : request.secondFactorVerified === true ? true : undefined,
    );
  }
}
