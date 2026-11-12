import { AFRICAN_COUNTRIES } from './african-countries';
import { cellStatus, projectClaims } from './profile-claims.helper';
import { ProfileClaimsService } from './profile-claims.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-001 (BP-BLUEPRINT-0022-001, BP-BLUEPRINT-0022-AC-001). */
describe('FR-001 reach claims: availability only from evidenced cells', () => {
  const cell = (
    subject: string,
    status: string,
    evidence_ref: string | null,
  ) => ({
    dimension: 'country',
    subject,
    label: subject,
    status,
    evidence_ref,
  });

  it('keeps all 54 countries in engineering scope, every one UNAVAILABLE without a cell', () => {
    const cells = projectClaims([]);
    expect(AFRICAN_COUNTRIES).toHaveLength(54);
    expect(new Set(AFRICAN_COUNTRIES.map((c) => c.code)).size).toBe(54);
    expect(cells.filter((c) => c.dimension === 'country')).toHaveLength(54);
    expect(cells.every((c) => c.status === 'UNAVAILABLE')).toBe(true);
  });

  it('marks a country EVIDENCED only when its cell is EVIDENCED and names evidence', () => {
    const cells = projectClaims([
      cell('KE', 'EVIDENCED', 'ev-1'),
      cell('GH', 'EVIDENCED', null),
    ]);
    const by = (code: string) => cells.find((c) => c.subject === code)?.status;
    expect(by('KE')).toBe('EVIDENCED');
    expect(by('GH')).toBe('UNAVAILABLE');
    expect(by('NG')).toBe('UNAVAILABLE');
    expect(cellStatus(undefined)).toBe('UNAVAILABLE');
  });

  it('lists non-country cells (e.g. planned languages) as not available (O-08-2)', () => {
    const cells = projectClaims([
      {
        dimension: 'locale',
        subject: 'sw',
        label: 'Kiswahili',
        status: 'PLANNED',
        evidence_ref: null,
      },
    ]);
    expect(cells).toContainEqual({
      dimension: 'locale',
      subject: 'sw',
      label: 'Kiswahili',
      status: 'UNAVAILABLE',
    });
  });

  it('answers every cell UNAVAILABLE when the tenant has no cohort or no ACTIVE manifest', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const service = new ProfileClaimsService(prisma as never);
    const view = await service.claimsForTenant('tenant-1');
    expect(view.profile).toBeNull();
    expect(view.cells.every((c) => c.status === 'UNAVAILABLE')).toBe(true);
    prisma.cohort_members.findFirst.mockResolvedValueOnce({
      cohort_key: 'first-school',
    });
    expect((await service.claimsForTenant('tenant-1')).profile).toBeNull();
    expect(prisma.profile_cells.findMany).not.toHaveBeenCalled();
  });

  it('reads the ACTIVE manifest profile cells with a bounded read', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockResolvedValue({
      cohort_key: 'first-school',
    });
    prisma.release_manifests.findFirst.mockResolvedValue({
      profile_key: 'p1',
      profile_version: 3,
    });
    prisma.profile_cells.findMany.mockResolvedValue([
      cell('KE', 'EVIDENCED', 'ev'),
    ]);
    const view = await new ProfileClaimsService(
      prisma as never,
    ).claimsForTenant('tenant-1');
    expect(view.profile).toEqual({ profile_key: 'p1', version: 3 });
    expect(prisma.release_manifests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          state: 'ACTIVE',
          cohort_key: 'first-school',
        }),
      }),
    );
    expect(prisma.profile_cells.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 500,
        where: { profile_key: 'p1', profile_version: 3 },
      }),
    );
  });
});
