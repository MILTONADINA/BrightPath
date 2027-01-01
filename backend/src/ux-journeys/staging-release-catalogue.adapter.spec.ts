import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import type { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { recordScreenVocabulary } from './record-screen-publication.helper';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
} from './release-catalogue.port';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from './staging-release-catalogue.adapter';
import { TENANT_OWNER_OPERATION_IDS } from '../auth/role-grants/tenant-owner-operations.catalogue';
import {
  LiveUxOperationGrants,
  uxOperationGrantsFor,
  uxReleaseCatalogueFor,
  VerifiedUxReleaseCatalogue,
} from './verified-release-catalogue.adapter';

const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

const projection = Object.freeze(
  new Set<RoleCapability>(['BP-ATTENDANCE-POLICY-001', 'BP-GRADE-PUBLISH-001']),
) as ReadonlySet<RoleCapability>;
const staging = { projection };
const prisma = {} as SchoolCapabilityClient;
const reader = (installed: boolean) =>
  ({ installed: () => installed }) as unknown as ReleaseAuthorityProfileReader;

describe('ADR-007 2a / INV-AUTHZ-045 staging capability projection', () => {
  beforeEach(() => schoolCapabilityGrants.mockReset());

  it('INV-AUTHZ-045 an installed production boot source always wins over a staging projection', () => {
    expect(uxReleaseCatalogueFor(reader(true), staging)).toBeInstanceOf(
      VerifiedUxReleaseCatalogue,
    );
    expect(uxOperationGrantsFor(prisma, reader(true), staging)).toBeInstanceOf(
      LiveUxOperationGrants,
    );
  });

  it('INV-AUTHZ-045 without an installation or a signed staging projection the defaults stay Unsigned/DenyAll', () => {
    expect(
      uxReleaseCatalogueFor(reader(false), EMPTY_RELEASE_ADMISSION),
    ).toBeInstanceOf(UnsignedUxReleaseCatalogue);
    expect(uxReleaseCatalogueFor(reader(false))).toBeInstanceOf(
      UnsignedUxReleaseCatalogue,
    );
    expect(
      uxOperationGrantsFor(prisma, reader(false), EMPTY_RELEASE_ADMISSION),
    ).toBeInstanceOf(DenyAllUxOperationGrants);
  });

  it('INV-AUTHZ-045 a signed staging projection selects the staging adapters and publishes exactly its capabilities and the owner operations (FR-009d) on the portal', async () => {
    const catalogue = uxReleaseCatalogueFor(reader(false), staging);
    expect(catalogue).toBeInstanceOf(StagingUxReleaseCatalogue);
    expect(uxOperationGrantsFor(prisma, reader(false), staging)).toBeInstanceOf(
      StagingUxOperationGrants,
    );
    // Vocabulary only, grants decide who is answered: the manifest's rows, the
    // pending ids (FR-009d) and the named capabilities (FR-009a).
    const published = [
      'BP-ATTENDANCE-POLICY-001',
      // J010 (PROVISIONAL b1229): the audience and quiet-hours menu ids.
      'BP-COMMS-AUDIENCE-DRAFT-001',
      'BP-COMMS-AUDIENCE-PUBLISH-001',
      'BP-COMMS-QUIET-HOURS-DRAFT-001',
      'BP-COMMS-QUIET-HOURS-SIGN-001',
      // Reason: FR-009d publishes the pending ids here.
      // Ledger BM-126, BM-139. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
      // supervisor ruling 2026-12-23, owner confirms before main
      'BP-EMPLOYMENT-HIRE-001',
      // Reason: FR-009e publishes the pending duty beside its route's catalogue row.
      // Ledger BM-147. Review file: merge-receipts/verifier-section-link-pending-id-b3695919f9.json
      // supervisor ruling 2026-12-23, owner confirms before main
      'BP-ENROLMENT-SECTION-LINK-001:APPROVE',
      // The research approval duties (J011, J015), pending registration.
      // Ledger BM-306. Review file: merge-receipts/verifier-b0101-research-ethics.json
      // supervisor ruling 2026-12-23, owner confirms before main
      'university.research_data_grant.issue:APPROVE',
      'university.research_ethics_approval.record:APPROVE',
      // Feature 77 FR-040 (ledger BM-402). No accepted review on file.
      'university.research_supervisor_assignment.record:APPROVE',
      'university.research_examiner_appointment.record:APPROVE',
      'university.research_result.issue:APPROVE',
      'BP-GRADE-PUBLISH-001',
      'BP-NAMED-CAPABILITY-001',
      ...Object.keys(SCHOOL_CAPABILITIES),
      ...recordScreenVocabulary(),
      ...TENANT_OWNER_OPERATION_IDS,
    ].sort();
    await expect(catalogue.current('t1')).resolves.toEqual({
      releaseState: 'ADMITTED',
      published: published.map((operationId) => ({
        operationId,
        surfaces: ['portal'],
      })),
    });
  });

  it('INV-AUTHZ-045 staging grants are the live school grants of the caller kept only for projected capabilities', async () => {
    schoolCapabilityGrants.mockResolvedValue([
      { organizationId: 's1', capability: 'BP-ATTENDANCE-POLICY-001' },
      { organizationId: 's1', capability: 'BP-LEARNER-ONBOARD-001' },
    ]);
    const grants = new StagingUxOperationGrants(prisma, projection);
    await expect(
      grants.grantedOperations('t1', 'u1', 'portal'),
    ).resolves.toEqual(new Set(['BP-ATTENDANCE-POLICY-001']));
    expect(schoolCapabilityGrants).toHaveBeenCalledWith(prisma, {
      tenantId: 't1',
      principalId: 'u1',
      capabilities: ['BP-ATTENDANCE-POLICY-001', 'BP-GRADE-PUBLISH-001'],
    });
  });

  it('INV-AUTHZ-045 FR-009b: the staging platform scope publishes the operator ids a route admits, whichever school capabilities the manifest names', async () => {
    const platform = await (
      uxReleaseCatalogueFor(reader(false), staging) as StagingUxReleaseCatalogue
    ).currentPlatform();
    expect(platform.releaseState).toBe('ADMITTED');
    expect(platform.published).toEqual(
      [
        'BP-AUDIT-SEARCH-001',
        'BP-GRANT-ISSUE-001',
        'BP-GRANT-REVOKE-001',
        'BP-OPS-SIGNAL-001',
        'BP-SAAS-ACTIVATE-001',
        'BP-TENANT-PROVISION-001',
        'BP-TENANT-RESTRICT-001',
        // J168: the operator's own duty rules, by the live grant alone.
        'access.duty_rules.platform.draft_list',
        // J111: no release row; answered to the holder of its stored duty.
        'platform.plan_entitlements.list',
        // Operator screens (J023-J027): vocabulary; answered per person only.
        'profile.claims.tenant_read',
        'profile.claims.check',
        'profile.budget.record',
        'profile.locale.evidence_submit',
        'profile.locale.admit',
        'ops.signal_inventory.draft',
        'ops.webhook_retention.manage',
        'ops.job_retention.manage',
        'ops.signal_inventory.approve',
        'release.cohort_membership.draft_list',
        'platform.performance.read',
        'platform.feature_catalogue.list',
        // P5-44: the country profile catalogue screen.
        'platform.country_profile.publish',
      ].map((operationId) => ({ operationId, surfaces: ['portal'] })),
    );
  });

  it('INV-AUTHZ-045 FR-094: a live grant alone answers no operator screen; with a roster admission it answers that one', async () => {
    const client = {
      profiles: {
        findUnique: () => Promise.resolve({ tenant_id: null }),
        findMany: () =>
          Promise.resolve([{ id: 'u1', status: 'active', archived_at: null }]),
      },
      access_grants: {
        findMany: () =>
          Promise.resolve([
            { id: 'g1', principal_id: 'u1', effective_from: new Date(0) },
          ]),
      },
      platform_grant_revocations: { findMany: () => Promise.resolve([]) },
    } as unknown as SchoolCapabilityClient;
    const published = new Set(['profile.claims.check', 'profile.locale.admit']);
    const alone = new StagingUxOperationGrants(client, projection);
    await expect(
      alone.grantedPlatformOperations('u1', 'portal', published),
    ).resolves.toEqual(new Set());
    const rostered = new StagingUxOperationGrants(
      client,
      projection,
      undefined,
      {
        wouldAdmit: (_person, capability) =>
          Promise.resolve(capability === 'profile.claims.check'),
      },
    );
    await expect(
      rostered.grantedPlatformOperations('u1', 'portal', published),
    ).resolves.toEqual(new Set(['profile.claims.check']));
    // FR-013 AC5: the publisher alone is offered the membership screen too.
    const screen = 'release.cohort_membership.draft_list';
    const holding = (duty: string) =>
      new StagingUxOperationGrants(client, projection, undefined, {
        wouldAdmit: (_person, capability) =>
          Promise.resolve(capability === duty),
      }).grantedPlatformOperations('u1', 'portal', new Set([screen]));
    await expect(holding('release.cohort_membership.publish')).resolves.toEqual(
      new Set([screen]),
    );
    await expect(holding('profile.claims.check')).resolves.toEqual(new Set());
  });

  it('INV-AUTHZ-045 the staging platform grants answer nothing its projection does not publish', async () => {
    const grants = new StagingUxOperationGrants(prisma, projection);
    await expect(
      grants.grantedPlatformOperations(
        'u1',
        'portal',
        new Set(['BP-ATTENDANCE-POLICY-001']),
      ),
    ).resolves.toEqual(new Set());
  });

  it('INV-AUTHZ-045 a staging projection grants nothing on a non-portal surface and reads nothing when empty', async () => {
    await expect(
      new StagingUxOperationGrants(prisma, projection).grantedOperations(
        't1',
        'u1',
        'native',
      ),
    ).resolves.toEqual(new Set());
    await expect(
      new StagingUxOperationGrants(prisma, new Set()).grantedOperations(
        't1',
        'u1',
        'portal',
      ),
    ).resolves.toEqual(new Set());
    expect(schoolCapabilityGrants).not.toHaveBeenCalled();
  });
});
