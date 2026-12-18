import { ErrorCode } from '../common/errors/error-codes';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { ProfileClaimsService } from './profile-claims.service';
import { findActiveCohortKey } from './release-control-read.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * features/feature-08 FR-009 (INV-TENANCY-001, ADR-006) over the real profile
 * claims, cohort-key and access services. Only Prisma is doubled.
 */
describe('feature 08 FR-009 NOT_PROVEN (cohort-membership write transition absent; see the inner title) row proof', () => {
  it('INV-TENANCY-001 FR-009 NOT_PROVEN (cohort-membership change has no control-plane write transition or receipt: its grant source is undecided, OWNER-GRANT-001): every tenant-scoped cohort read carries the explicit tenant predicate, the cohort key is server-derived, no write path exists, and control-plane capability cannot be held by a tenant', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'coh-1' });
    prisma.release_manifests.findFirst.mockResolvedValue(null);

    const claims = await new ProfileClaimsService(
      prisma as never,
    ).claimsForTenant('tenant-9');
    const cohortKey = await findActiveCohortKey(prisma as never, 'tenant-8');

    expect(
      prisma.cohort_members.findFirst.mock.calls.map((c) => c[0].where),
    ).toEqual([
      { tenant_id: 'tenant-9', status: 'ACTIVE' },
      { tenant_id: 'tenant-8', status: 'ACTIVE' },
    ]);
    // The manifest is read by the cohort the active membership row carries, never
    // by a caller-selected cohort key.
    expect(
      prisma.release_manifests.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ cohort_key: 'coh-1', state: 'ACTIVE' });
    expect(cohortKey).toBe('coh-1');
    expect(claims.profile).toBeNull();
    // No membership transition is driven: the row's write half is absent.
    expect(prisma.cohort_members.create).not.toHaveBeenCalled();
    expect(prisma.cohort_members.updateMany).not.toHaveBeenCalled();

    const access = new CohortProfilesAccessService({
      platformGranted: jest.fn().mockResolvedValue(true),
      tenantGranted: jest.fn().mockResolvedValue(true),
    });
    // A true tenant grant still cannot authorize a control-plane capability.
    await expect(
      access.requireTenant('t', 'a', 'release.cohort.read'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
    // And a true platform grant cannot authorize a tenant-scoped capability.
    await expect(
      access.requirePlatform('a', 'profile.claims.read'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
  });
});
