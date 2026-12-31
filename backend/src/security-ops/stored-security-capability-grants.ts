import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import {
  SECURITY_OPERATIONS_CAPABILITIES,
  type SecurityOperationsCapability,
} from '../common/capabilities/security-operations.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { securityGrantSchool } from './security-grant-school.helper';
import type { SecurityCapabilityGrantSource } from './security-operations-capability.guard';

/**
 * Feature 30 FR-073: security grants are the stored named school grants,
 * decided by the one reader at the caller's own leaf school (the school the
 * security records are scoped to; PROVISIONAL: with none on the profile, the
 * one school of their security grants). No school, no capability. A capability that
 * needs a second factor the session did not prove is left out.
 */
@Injectable()
export class StoredSecurityCapabilityGrants implements SecurityCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async grantSchool(
    tenantId: string,
    actorUserId: string,
    chosen?: string,
  ): Promise<string | null> {
    if (!tenantId || !actorUserId) return null;
    const profile = await this.prisma.profiles.findFirst({
      where: { id: actorUserId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!profile) return null;
    if (chosen === undefined && profile.organization_id)
      return profile.organization_id;
    return securityGrantSchool(this.prisma, tenantId, actorUserId, chosen);
  }

  async grantedCapabilities(
    tenantId: string,
    actorUserId: string,
    secondFactorVerified = false,
    chosen?: string,
  ): Promise<readonly SecurityOperationsCapability[]> {
    if (!tenantId || !actorUserId) return [];
    const schoolId = await this.grantSchool(tenantId, actorUserId, chosen);
    if (!schoolId) return [];
    const now = new Date();
    const held: SecurityOperationsCapability[] = [];
    for (const capability of SECURITY_OPERATIONS_CAPABILITIES) {
      try {
        const holds = await holdsCapability(
          tenantId,
          schoolId,
          capability,
          actorUserId,
          now,
          this.prisma,
          secondFactorVerified,
        );
        if (holds) held.push(capability);
      } catch (error) {
        const stepUp =
          error instanceof DomainException &&
          error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED;
        if (!stepUp) throw error;
      }
    }
    return held;
  }
}
