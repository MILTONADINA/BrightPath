import { ErrorCode } from '../common/errors/error-codes';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { ProfileClaimsService } from './profile-claims.service';
import { findActiveCohortKey } from './release-control-read.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * Feature 08 FR-009 (INV-TENANCY-001, ADR-006). Only reads and capability
 * separation exist: no cohort-membership WRITE transition exists and its
 * grant source is open (OWNER-GRANT-001), so the row is NOT_PROVEN.
 */
describe('feature 08 scope proof', () => {
  it('INV-TENANCY-001 FR-009 NOT_PROVEN: tenant reads carry an explicit tenant predicate and tenants cannot hold control-plane capability; membership-change write transition is absent', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await new ProfileClaimsService(prisma as never).claimsForTenant('tenant-9');
    await findActiveCohortKey(prisma as never, 'tenant-8');
    expect(
      prisma.cohort_members.findFirst.mock.calls.map((c) => c[0].where),
    ).toEqual([
      { tenant_id: 'tenant-9', status: 'ACTIVE' },
      { tenant_id: 'tenant-8', status: 'ACTIVE' },
    ]);
    const access = new CohortProfilesAccessService({
      platformGranted: jest.fn().mockResolvedValue(true),
      tenantGranted: jest.fn().mockResolvedValue(true),
    });
    await expect(
      access.requireTenant('t', 'a', 'release.cohort.read'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
  });
});
