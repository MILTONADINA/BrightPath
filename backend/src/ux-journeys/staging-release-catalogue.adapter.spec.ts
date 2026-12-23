import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import type { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
} from './release-catalogue.port';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from './staging-release-catalogue.adapter';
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

  it('INV-AUTHZ-045 a signed staging projection selects the staging adapters and publishes exactly its capabilities and the owner operations (FR-009b) on the portal', async () => {
    const catalogue = uxReleaseCatalogueFor(reader(false), staging);
    expect(catalogue).toBeInstanceOf(StagingUxReleaseCatalogue);
    expect(uxOperationGrantsFor(prisma, reader(false), staging)).toBeInstanceOf(
      StagingUxOperationGrants,
    );
    await expect(catalogue.current('t1')).resolves.toEqual({
      releaseState: 'ADMITTED',
      published: [
        { operationId: 'BP-ATTENDANCE-POLICY-001', surfaces: ['portal'] },
        { operationId: 'BP-GRADE-PUBLISH-001', surfaces: ['portal'] },
        { operationId: 'school.archive', surfaces: ['portal'] },
        { operationId: 'school.create', surfaces: ['portal'] },
        { operationId: 'school.move', surfaces: ['portal'] },
        { operationId: 'school.rename', surfaces: ['portal'] },
        { operationId: 'staff.school.transfer', surfaces: ['portal'] },
        { operationId: 'tenant.cancel', surfaces: ['portal'] },
        { operationId: 'tenant.domain.claim', surfaces: ['portal'] },
        { operationId: 'tenant.lifecycle.read', surfaces: ['portal'] },
        { operationId: 'tenant.slug.claim', surfaces: ['portal'] },
      ],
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

  it('INV-AUTHZ-045 the staging platform scope publishes only the platform-operator operations its projection names', async () => {
    await expect(
      new StagingUxReleaseCatalogue(projection).currentPlatform(),
    ).resolves.toEqual({ releaseState: 'ADMITTED', published: [] });
    const withOperator = new StagingUxReleaseCatalogue(
      new Set<RoleCapability>([
        'BP-ATTENDANCE-POLICY-001',
        'BP-GRANT-ISSUE-001',
      ]),
    );
    await expect(withOperator.currentPlatform()).resolves.toEqual({
      releaseState: 'ADMITTED',
      published: [{ operationId: 'BP-GRANT-ISSUE-001', surfaces: ['portal'] }],
    });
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
