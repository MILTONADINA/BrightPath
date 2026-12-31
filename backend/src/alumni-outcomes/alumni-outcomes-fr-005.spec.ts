/**
 * FR-005 (BP-BLUEPRINT-0728-001): only consented, coarsened geography; a
 * precise-person map is refused; minimum cohort on every projection,
 * including intersecting filters.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertPrecisionAllowed,
  projectGeography,
} from './alumni-geography.helper';
import { AlumniGeographyService } from './alumni-geography.service';
import { CTX } from './alumni-outcomes.spec-helper';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { unboundEvidence } from './governed-evidence/evidence-double.spec-helper';
import {
  build,
  ctx,
  geography,
  release,
} from './governed-evidence/evidence-fixtures.spec';

describe('FR-005 coarse consented geography', () => {
  it.each([['CITY'], ['PRECISE']] as const)(
    '%s precision is refused',
    (level) => {
      expect(() => assertPrecisionAllowed(level, 'REGION')).toThrow(
        expect.objectContaining({
          code: ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
        }),
      );
    },
  );

  it('country-only consent cannot answer a region request', () => {
    expect(() => assertPrecisionAllowed('REGION', 'COUNTRY')).toThrow();
    expect(() => assertPrecisionAllowed('COUNTRY', 'COUNTRY')).not.toThrow();
    expect(() => assertPrecisionAllowed('COUNTRY', null)).toThrow();
  });

  it('regions under 10 are withheld with complementary suppression; no person markers', () => {
    const p = projectGeography('COUNTRY', null, [
      { region_code: 'KE', count: 40 },
      { region_code: 'UG', count: 3 },
      { region_code: 'TZ', count: 15 },
    ]);
    expect(p.person_markers).toEqual([]);
    expect(p.regions.filter((r) => r.suppressed).map((r) => r.key)).toEqual([
      'UG',
      'TZ',
    ]);
  });

  it('an intersecting filter whose total is below 10 is withheld whole', () => {
    const p = projectGeography('REGION', null, [
      { region_code: 'KE-30', count: 5 },
      { region_code: 'KE-47', count: 4 },
    ]);
    expect(p).toMatchObject({ total: null, regions: [] });
  });

  it('a city request never reaches the database and is signalled', async () => {
    const evidence = unboundEvidence();
    const findInForce = jest
      .spyOn(evidence, 'findInForce')
      .mockImplementation();
    const service = new AlumniGeographyService(
      prismaClientDouble({}),
      evidence,
    );
    await expect(
      service.project(CTX, { organization_id: 'o-1', level: 'CITY' }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
    });
    expect(findInForce).not.toHaveBeenCalled();
  });

  it('reads are scoped to tenant and leaf and consent level', async () => {
    const h = await build();
    // 36 country consents, only 24 of them also for region.
    const receipt = geography();
    await release(h, {
      ...receipt,
      level: 'REGION',
      members: receipt.members.map((m, i) => ({
        ...m,
        grants: m.grants.filter((g) => i < 24 || g.field !== 'LOCATION_REGION'),
      })),
    });
    const service = new AlumniGeographyService(
      prismaClientDouble(h.prisma),
      h.service,
    );
    h.tx.alumni_evidence_publications.findFirst.mockClear();
    const p = await service.project(ctx, {
      organization_id: ctx.organizationId,
      level: 'REGION',
    });
    expect(p.total).toBe(24);
    expect(
      h.tx.alumni_evidence_publications.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      subject_key: 'REGION:',
    });
    expect(h.tx.audit_logs.rows.at(-1)?.action).toBe('alumni.geography.read');
  });
});
