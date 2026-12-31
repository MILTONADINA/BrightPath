/**
 * Feature 30 FR-072c: the tertiary grant ports answered by the one stored
 * reader (FR-072), for the resource's school and the real actor. No query of
 * their own, no role label. An impersonated request holds nothing.
 */
import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { TertiaryOfferingCapability } from '../common/capabilities/tertiary-offering.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import type {
  TertiaryCapabilityGrantSource,
  TertiaryCapabilityRequest,
} from './university-tertiary-ports';

@Injectable()
export class StoredTertiaryCapabilityGrants extends TertiaryCapabilityGrants {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async has(
    context: UniversityAuthorizationContext,
    capability: TertiaryOfferingCapability,
    organizationId: string,
  ): Promise<boolean> {
    if (context.impersonated) return false;
    return holdsCapability(
      context.tenantId,
      organizationId,
      capability,
      context.userId,
      new Date(),
      this.prisma,
      context.secondFactorVerified === true,
    );
  }
}

@Injectable()
export class StoredStructureCapabilityGrants implements TertiaryCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async isGranted(request: TertiaryCapabilityRequest): Promise<boolean> {
    if (request.impersonated) return false;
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
}
