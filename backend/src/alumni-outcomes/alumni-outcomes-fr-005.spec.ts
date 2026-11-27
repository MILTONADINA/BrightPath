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
    const prisma = {
      alumni_geography_projection: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
    };
    const service = new AlumniGeographyService(prisma as never);
    await expect(
      service.project(CTX, { organization_id: 'o-1', level: 'CITY' }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
    });
    expect(prisma.alumni_geography_projection.findFirst).not.toHaveBeenCalled();
  });

  it('reads are scoped to tenant and leaf and consent level', async () => {
    const tx = {
      alumni_report_reads: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const asOf = new Date('2026-01-01');
    const prisma = {
      alumni_geography_projection: {
        findFirst: jest.fn().mockResolvedValue({ as_of: asOf }),
        findMany: jest
          .fn()
          .mockResolvedValue([{ region_code: 'KE', count: 20 }]),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniGeographyService(prisma as never);
    const p = await service.project(CTX, {
      organization_id: 'o-1',
      level: 'REGION',
    });
    expect(p.total).toBe(20);
    expect(
      prisma.alumni_geography_projection.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      consent_level: { in: ['REGION'] },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.geography.read',
    );
  });
});
