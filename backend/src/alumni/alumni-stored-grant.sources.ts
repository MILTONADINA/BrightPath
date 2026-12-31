/**
 * The alumni grant sources over the one school-capability reader (feature 30
 * FR-072): stored named grants only, no role label. None of the three ports
 * carries the session, so no second factor is passed: a capability that needs
 * one is not held (features 45, 46 and 48, PROVISIONAL).
 */
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import { ALUMNI_SECOND_FACTOR_DOOR_IDS } from './alumni-second-factor.helper';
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
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { AlumniDmCapabilityGrantPort } from './alumni-dm-capability-grants.port';
import type { AlumniEventGrantSource } from './alumni-event-capability.guard';

/** A grant that would admit only with a second factor is not held here. */
async function withoutFactor<T>(read: Promise<T>, notHeld: T): Promise<T> {
  try {
    return await read;
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
    )
      return notHeld;
    throw error;
  }
}

function schoolsWithoutFactor(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  capability: string,
): Promise<string[]> {
  return withoutFactor(
    schoolsHolding(tenantId, principalId, capability, new Date(), prisma),
    [],
  );
}

/** Feature 47: `userId` is the real actor; the actor builder refuses impersonation. */
export function storedAlumniJobsCapability(prisma: PrismaService) {
  return (
    tenantId: string,
    userId: string,
    organizationId: string,
    capability: string,
  ): Promise<boolean> =>
    withoutFactor(
      holdsCapability(
        tenantId,
        organizationId,
        capability,
        userId,
        new Date(),
        prisma,
      ),
      false,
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
    return withoutFactor(
      schoolsHolding(
        input.tenantId,
        input.principalId,
        input.capability,
        new Date(),
        this.prisma,
        input.secondFactorVerified === true &&
          ALUMNI_SECOND_FACTOR_DOOR_IDS.has(input.capability),
      ),
      [],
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
    const schools = await schoolsWithoutFactor(
      this.prisma,
      tenantId,
      actorUserId,
      capability,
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
        query.secondFactorVerified === true,
      ),
    );
    // The fund grants are visible only to the AO-7 request path.
    return new Set(
      ALUMNI_OEC_CAPABILITIES.filter(
        (id) =>
          held.has(id) &&
          (ALUMNI_SECOND_FACTOR_DOOR_IDS.has(id) ||
            (query.restrictedFunds &&
              query.secondFactorVerified &&
              (id === 'finance.fund.allocate' ||
                id === 'finance.fund.correct')) ||
            SCHOOL_CAPABILITIES[id]?.mfa !== 'REQUIRED'),
      ),
    );
  }
}
