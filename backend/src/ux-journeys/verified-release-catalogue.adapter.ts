import { Injectable } from '@nestjs/common';
import { examSchools } from '../tertiary-accommodation/stored-exam-grants';
import {
  EXAM_APPROVE,
  EXAM_READ,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import type {
  DeliverySurface,
  PublishedOperation,
} from '../common/graph-ux-journeys-policy-helper';
import {
  FINANCE_APPROVAL_CAPABILITIES,
  ROLE_CAPABILITIES,
  SCHOOL_ROLES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import type { TenantOwnerRecordSource } from '../auth/role-grants/authority-source.ports';
import {
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  capabilitiesVisibleAt,
  releaseRequirementOf,
} from '../auth/role-grants/school-capability-holding.helper';
import { SCHOOL_CAPABILITIES as NAMED_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import type { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from './staging-release-catalogue.adapter';
import type { StagingOperatorRelease } from './staging-operator-publication.helper';
import { rowOfCapability } from './approve-duty-publication.helper';
import {
  approverDutiesOf,
  approverDutyVocabulary,
} from './route-admission-publication.helper';
import {
  openedRouteOperations,
  platformOperatorOperations,
  platformPublished,
  platformScopeOperations,
} from './platform-operator-operations.helper';
import {
  NO_OPERATOR_SCREENS,
  type OperatorScreenAdmission,
} from './operator-screen-admission';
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
    // FR-009c: a listed row also publishes its approve duty on the same
    // surfaces; only a holder of the duty is ever granted it.
    for (const duty of FINANCE_APPROVAL_CAPABILITIES) {
      const on = surfaces.get(rowOfCapability(duty));
      if (on) surfaces.set(duty, on);
    }
    // FR-009e: the approve duty of a named-approver family, on its row's surfaces.
    for (const [row, duty] of approverDutyVocabulary((r) => surfaces.has(r)))
      surfaces.set(duty, surfaces.get(row)!);
    // FR-009a: a named school capability is published only on the surfaces of
    // the requirement its catalogue row names, when a profile lists it.
    for (const id of Object.keys(NAMED_CAPABILITIES)) {
      const requirement = releaseRequirementOf(id);
      const on = requirement ? surfaces.get(requirement) : undefined;
      if (on) surfaces.set(id, on);
    }
    const published: PublishedOperation[] = [...surfaces.keys()]
      .sort()
      .map((operationId) => ({
        operationId,
        surfaces: [...(surfaces.get(operationId) ?? [])].sort(),
      }));
    return { releaseState: 'ADMITTED', published };
  }

  /**
   * ADR-007 platform scope: the verified profiles installed on this deployment
   * are the only release authority a tenant-less principal has. The published
   * vocabulary is the platform-operator operations those selected profiles
   * require on the portal surface, plus the operator route operations the
   * PUBLICATION profile opens (INV-AUTHZ-344; it may stand alone, before any
   * school or tenant profile exists). With neither, the release authority is
   * unavailable, never ADMITTED.
   */
  async currentPlatform(): Promise<UxReleaseCatalogue> {
    const read = await this.reader.admittedInstalledProfiles();
    if (!read.ok) return new UnsignedUxReleaseCatalogue().current();
    const routes = await openedRouteOperations((executionId) =>
      this.reader.publicationOpens(executionId),
    );
    if (read.profiles.length === 0 && routes.length === 0)
      return new UnsignedUxReleaseCatalogue().current();
    const required = platformPublished(
      read.profiles
        .filter((profile) => deliverySurfaceOf(profile.surface) === 'portal')
        .flatMap((profile) => profile.requirements),
    );
    return { releaseState: 'ADMITTED', published: [...required, ...routes] };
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
    private readonly screens: OperatorScreenAdmission = NO_OPERATOR_SCREENS,
  ) {}

  async grantedOperations(
    tenantId: string,
    actorUserId: string,
    surface: DeliverySurface,
    actingSchoolId: string | null = null,
  ): Promise<ReadonlySet<string>> {
    const read = await this.reader.admittedProfiles(tenantId);
    // The catalogue was admitted a moment ago; a refusal now is the registered
    // unavailable response, never an empty-but-complete projection.
    if (!read.ok) throw releaseAuthorityUnavailable();
    const admittedAt = new Map<string, Set<string>>();
    // Operations the requested surface publishes, whatever the profile's scope:
    // a platform-operator grant is tenant- and school-less, so its own list A
    // rows are admitted by the same published set, never by a school profile.
    const publishedForSurface = new Set<string>();
    for (const profile of read.profiles) {
      if (deliverySurfaceOf(profile.surface) !== surface) continue;
      for (const id of profile.requirements) publishedForSurface.add(id);
      if (profile.scope.kind !== 'SCHOOL') continue;
      const school = profile.scope.leaf_school_id;
      const set = admittedAt.get(school) ?? new Set<string>();
      for (const id of profile.requirements) set.add(id);
      admittedAt.set(school, set);
    }
    const platform = await platformOperatorOperations(this.prisma, {
      principalId: actorUserId,
      published: publishedForSurface,
    });
    if (admittedAt.size === 0) return platform;
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorUserId,
      capabilities: SCHOOL_CAPABILITIES,
    });
    const school = grants
      // A profile lists rows; an approve duty is admitted through its row.
      .filter((g) =>
        admittedAt.get(g.organizationId)?.has(rowOfCapability(g.capability)),
      )
      .map((g) => g.capability);
    const named = await this.namedAt(
      tenantId,
      actorUserId,
      actingSchoolId,
      actingSchoolId ? admittedAt.get(actingSchoolId) : undefined,
    );
    const held = new Set<string>([...school, ...named, ...platform]);
    // Exam arrangement grants are principal capabilities, not school duties.
    const examList = 'tertiary.exam_accommodation.list';
    if (surface === 'portal' && publishedForSurface.has(examList)) {
      for (const permission of [EXAM_READ, EXAM_APPROVE] as const) {
        const schools = await examSchools(
          this.prisma,
          tenantId,
          actorUserId,
          permission,
        );
        if (schools.some((id) => admittedAt.get(id)?.has(examList))) {
          held.add(examList);
          break;
        }
      }
    }
    return held;
  }

  /**
   * FR-009a: named capabilities of the acting school, display only, each kept
   * only through the requirement its row names in that school's profile.
   */
  private async namedAt(
    tenantId: string,
    actorUserId: string,
    school: string | null,
    admitted: ReadonlySet<string> | undefined,
  ): Promise<string[]> {
    if (!school || !admitted) return [];
    const visible = await capabilitiesVisibleAt(
      tenantId,
      school,
      actorUserId,
      new Date(),
      this.prisma,
    );
    const duties = await approverDutiesOf(
      this.prisma,
      tenantId,
      school,
      actorUserId,
      (row) => admitted.has(row),
    ); // FR-009e
    return visible
      .filter((id) => {
        const requirement = releaseRequirementOf(id);
        return requirement !== undefined && admitted.has(requirement);
      })
      .concat(duties);
  }

  /**
   * A principal with no tenant has no installed profile scope of its own, so the
   * vocabulary it may advertise is what the release catalogue answered for the
   * PLATFORM scope (`published`, never the whole catalogue). The answer is still
   * only the rows a live PLATFORM grant backs. Portal only: the operator's
   * control-plane pages are portal routes, and no school row can enter this set.
   */
  async grantedPlatformOperations(
    actorUserId: string,
    surface: DeliverySurface,
    published: ReadonlySet<string>,
  ): Promise<ReadonlySet<string>> {
    if (surface !== 'portal') return new Set<string>();
    return platformScopeOperations(
      this.prisma,
      { principalId: actorUserId, published },
      this.screens,
    );
  }
}

/** What the staging adapters read of the resolved admission set. */
type StagingAdmission = Pick<ReleaseAdmissionSet, 'projection'> &
  StagingOperatorRelease;

/**
 * Bound by configuration, never by a mode switch: only a boot source installed
 * from the protected AC-012 inputs (verified and durably recorded at boot)
 * selects the verified adapters. Otherwise the defaults stay exactly
 * Unsigned/DenyAll. Each verified read re-verifies and fails closed anyway.
 */
export function uxReleaseCatalogueFor(
  reader: ReleaseAuthorityProfileReader,
  admission: StagingAdmission = EMPTY_RELEASE_ADMISSION,
): UxReleaseCataloguePort {
  if (reader.installed()) return new VerifiedUxReleaseCatalogue(reader);
  // ADR-007 2a: a verified LOCAL staging manifest only; never resolved in a
  // release-restricted runtime, and an installed production source always wins.
  return admission.projection.size > 0
    ? new StagingUxReleaseCatalogue(admission.projection, admission)
    : new UnsignedUxReleaseCatalogue();
}

export function uxOperationGrantsFor(
  prisma: SchoolCapabilityClient,
  reader: ReleaseAuthorityProfileReader,
  admission: StagingAdmission = EMPTY_RELEASE_ADMISSION,
  owners?: TenantOwnerRecordSource,
  screens?: OperatorScreenAdmission,
): UxOperationGrantPort {
  if (reader.installed())
    return new LiveUxOperationGrants(prisma, reader, screens);
  return admission.projection.size > 0
    ? new StagingUxOperationGrants(
        prisma,
        admission.projection,
        owners,
        screens,
      )
    : new DenyAllUxOperationGrants();
}
