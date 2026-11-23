import { Injectable } from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import type {
  DeliverySurface,
  PublishedOperation,
} from '../common/graph-ux-journeys-policy-helper';
import {
  ROLE_CAPABILITIES,
  SCHOOL_ROLES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import type { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
  type UxOperationGrantPort,
  type UxReleaseCatalogue,
  type UxReleaseCataloguePort,
} from './release-catalogue.port';

/**
 * The signed profile surface vocabulary is closed (profile-evidence-admission:
 * PORTAL, PWA, NATIVE, API, MARKETING). API is not a delivery surface, so an
 * API profile never puts anything on a navigation projection.
 */
const DELIVERY_SURFACE_OF_PROFILE: Readonly<Record<string, DeliverySurface>> =
  Object.freeze({
    PORTAL: 'portal',
    PWA: 'pwa',
    NATIVE: 'native',
    MARKETING: 'marketing',
  });

export function deliverySurfaceOf(surface: string): DeliverySurface | null {
  return Object.prototype.hasOwnProperty.call(
    DELIVERY_SURFACE_OF_PROFILE,
    surface,
  )
    ? DELIVERY_SURFACE_OF_PROFILE[surface]
    : null;
}

/** Every capability a school-scoped first-school role can hold (closed catalogue). */
const SCHOOL_CAPABILITIES: readonly RoleCapability[] = [
  ...new Set(SCHOOL_ROLES.flatMap((role) => ROLE_CAPABILITIES[role])),
];

/**
 * ADR-007 (Proposed): the operations admitted by the VERIFIED installed
 * release profiles of the caller's tenant, read through the release-authority
 * trust path (ReleaseAuthorityProfileReader). A missing installation, failed
 * verification, unreadable store or no selected profile answers exactly what
 * UnsignedUxReleaseCatalogue answers.
 */
@Injectable()
export class VerifiedUxReleaseCatalogue implements UxReleaseCataloguePort {
  constructor(private readonly reader: ReleaseAuthorityProfileReader) {}

  async current(tenantId: string): Promise<UxReleaseCatalogue> {
    const read = await this.reader.admittedProfiles(tenantId);
    if (!read.ok || read.profiles.length === 0)
      return new UnsignedUxReleaseCatalogue().current();
    const surfaces = new Map<string, Set<DeliverySurface>>();
    for (const profile of read.profiles) {
      const surface = deliverySurfaceOf(profile.surface);
      if (!surface) continue;
      for (const id of profile.requirements) {
        const set = surfaces.get(id) ?? new Set<DeliverySurface>();
        set.add(surface);
        surfaces.set(id, set);
      }
    }
    const published: PublishedOperation[] = [...surfaces.keys()]
      .sort()
      .map((operationId) => ({
        operationId,
        surfaces: [...(surfaces.get(operationId) ?? [])].sort(),
      }));
    return { releaseState: 'ADMITTED', published };
  }
}

/**
 * The caller's live OWNER-GRANT-001 school grants (the same store and rule the
 * list A operation guards use: schoolCapabilityGrants — tenant predicate,
 * ACTIVE, effective window, no revocation fact, active leaf school of the
 * tenant), each kept only when the verified profile selected for that exact
 * SCHOOL scope and the requested surface admits the capability. A grant in one
 * school is never admitted by another school's or the tenant's profile.
 */
@Injectable()
export class LiveUxOperationGrants implements UxOperationGrantPort {
  constructor(
    private readonly prisma: SchoolCapabilityClient,
    private readonly reader: ReleaseAuthorityProfileReader,
  ) {}

  async grantedOperations(
    tenantId: string,
    actorUserId: string,
    surface: DeliverySurface,
  ): Promise<ReadonlySet<string>> {
    const read = await this.reader.admittedProfiles(tenantId);
    // The catalogue was admitted a moment ago; a refusal now is the registered
    // unavailable response, never an empty-but-complete projection.
    if (!read.ok) throw releaseAuthorityUnavailable();
    const admittedAt = new Map<string, Set<string>>();
    for (const profile of read.profiles) {
      if (profile.scope.kind !== 'SCHOOL') continue;
      if (deliverySurfaceOf(profile.surface) !== surface) continue;
      const school = profile.scope.leaf_school_id;
      const set = admittedAt.get(school) ?? new Set<string>();
      for (const id of profile.requirements) set.add(id);
      admittedAt.set(school, set);
    }
    if (admittedAt.size === 0) return new Set<string>();
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorUserId,
      capabilities: SCHOOL_CAPABILITIES,
    });
    return new Set(
      grants
        .filter((g) => admittedAt.get(g.organizationId)?.has(g.capability))
        .map((g) => g.capability),
    );
  }
}

/**
 * Bound by configuration, never by a mode switch: only a boot source installed
 * from the protected AC-012 inputs (verified and durably recorded at boot)
 * selects the verified adapters. Otherwise the defaults stay exactly
 * Unsigned/DenyAll. Each verified read re-verifies and fails closed anyway.
 */
export function uxReleaseCatalogueFor(
  reader: ReleaseAuthorityProfileReader,
): UxReleaseCataloguePort {
  return reader.installed()
    ? new VerifiedUxReleaseCatalogue(reader)
    : new UnsignedUxReleaseCatalogue();
}

export function uxOperationGrantsFor(
  prisma: SchoolCapabilityClient,
  reader: ReleaseAuthorityProfileReader,
): UxOperationGrantPort {
  return reader.installed()
    ? new LiveUxOperationGrants(prisma, reader)
    : new DenyAllUxOperationGrants();
}
