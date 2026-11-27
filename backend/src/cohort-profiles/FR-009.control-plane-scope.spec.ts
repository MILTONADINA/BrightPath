import { ErrorCode } from '../common/errors/error-codes';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { DenyAllCohortProfilesCapabilityGrants } from './cohort-profiles-capability.port';
import { ProfileClaimsService } from './profile-claims.service';
import {
  listCohortMembers,
  listManifests,
} from './release-control-read.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-009 (INV-TENANCY-001, ADR-006, INV-AUTHZ-025): scope is derived, never selected. */
describe('FR-009 profile, cohort and manifest scope', () => {
  it('grants nothing by default (OWNER-GRANT-001) and answers one identical refusal', async () => {
    const access = new CohortProfilesAccessService(
      new DenyAllCohortProfilesCapabilityGrants(),
    );
    const errors = await Promise.all([
      access
        .requirePlatform('a', 'release.manifest.admit')
        .catch((e: unknown) => e),
      access
        .requireTenant('t', 'a', 'profile.claims.read')
        .catch((e: unknown) => e),
    ]);
    expect(Array.from(errors).length).toBeGreaterThan(0);
    for (const e of errors)
      expect(e).toMatchObject({
        code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
      });
  });

  it('never lets a tenant grant satisfy a control-plane capability, or the reverse', async () => {
    const grants = {
      platformGranted: jest.fn().mockResolvedValue(true),
      tenantGranted: jest.fn().mockResolvedValue(true),
    };
    const access = new CohortProfilesAccessService(grants);
    await expect(
      access.requireTenant('t', 'a', 'release.manifest.admit'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      access.requirePlatform('a', 'profile.claims.read'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      access.requirePlatform('a', 'release.manifest.admit'),
    ).resolves.toBeUndefined();
    expect(grants.tenantGranted).not.toHaveBeenCalled();
  });

  it('derives the cohort from the verified tenant with an explicit tenant predicate', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await new ProfileClaimsService(prisma as never).claimsForTenant('tenant-9');
    expect(prisma.cohort_members.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-9', status: 'ACTIVE' },
      }),
    );
  });

  it('pages control-plane reads at most 100 rows with the server-derived environment', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await listManifests(prisma as never, 'staging', { limit: 500 });
    expect(prisma.release_manifests.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { environment: 'staging' }, take: 101 }),
    );
    expect(
      prisma.release_manifests.findMany.mock.calls[0][0].select,
    ).not.toHaveProperty('manifest_bytes');
    await listCohortMembers(prisma as never, {});
    expect(prisma.cohort_members.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 26 }),
    );
  });
});
