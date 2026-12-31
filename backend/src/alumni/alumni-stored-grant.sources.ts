/**
 * The alumni grant sources over the one school-capability reader (feature 30
 * FR-072): stored named grants only, no role label. A capability that needs a
 * second factor is held only on this session's own proof (features 45, 46 and
 * 48, PROVISIONAL).
 */
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import { Injectable } from '@nestjs/common';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import {
  capabilitiesHeldAt,
  holdsCapability,
} from '../auth/role-grants/school-capability-holding.helper';
import type { AlumniDmCapability } from '../common/capabilities/alumni-directory-mentorship.capabilities';
import type { AlumniEventCapability } from '../common/capabilities/alumni-events.capabilities';
import {
  ALUMNI_OEC_CAPABILITIES,
  type AlumniOecCapability,
  type AlumniOecGrantQuery,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import type { AlumniDmCapabilityGrantPort } from './alumni-dm-capability-grants.port';
import type { AlumniEventGrantSource } from './alumni-event-capability.guard';

/** Feature 47: `userId` is the real actor; the actor builder refuses impersonation. */
export function storedAlumniJobsCapability(prisma: PrismaService) {
  return (
    tenantId: string,
    userId: string,
    organizationId: string,
    capability: string,
  ): Promise<boolean> =>
    holdsCapability(
      tenantId,
      organizationId,
      capability,
      userId,
      new Date(),
      prisma,
      sessionFactorProven(userId),
    );
}

/** Feature 46: `principalId` is the real actor; the guard refuses impersonation. */
@Injectable()
export class StoredAlumniEventGrantSource implements AlumniEventGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  schoolsHolding(input: {
    tenantId: string;
    principalId: string;
    capability: AlumniEventCapability;
    secondFactorVerified?: boolean;
  }): Promise<string[]> {
    // Names no record, so the reader's step-up refusal reaches the caller.
    return schoolsHolding(
      input.tenantId,
      input.principalId,
      input.capability,
      new Date(),
      this.prisma,
      input.secondFactorVerified === true ||
        sessionFactorProven(input.principalId),
    );
  }
}

/** Feature 45: the request names no school, so exactly one may hold it. */
@Injectable()
export class StoredAlumniDmCapabilityGrants implements AlumniDmCapabilityGrantPort {
  constructor(private readonly prisma: PrismaService) {}

  async grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: AlumniDmCapability,
  ): Promise<string | null> {
    const schools = await schoolsHolding(
      tenantId,
      actorUserId,
      capability,
      new Date(),
      this.prisma,
      sessionFactorProven(actorUserId),
    );
    return schools.length === 1 ? schools[0] : null;
  }
}

/** Feature 48: what the person holds at the one school asked about. */
@Injectable()
export class StoredAlumniOecGrantResolver implements AlumniOecGrantResolver {
  constructor(private readonly prisma: PrismaService) {}

  async capabilitiesFor(
    query: AlumniOecGrantQuery,
  ): Promise<ReadonlySet<AlumniOecCapability>> {
    const held = new Set(
      await capabilitiesHeldAt(
        query.tenantId,
        query.organizationId,
        query.userId,
        new Date(),
        this.prisma,
        query.secondFactorVerified === true ||
          sessionFactorProven(query.userId),
      ),
    );
    return new Set(ALUMNI_OEC_CAPABILITIES.filter((id) => held.has(id)));
  }
}
