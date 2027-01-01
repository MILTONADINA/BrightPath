import type { Prisma } from '@prisma/client';
import { isAfterEffectiveAddDropDeadline } from './university-registration-period-window.helper';

/** FR-009: the late override applies only once every touched offering is past its deadline. */
describe('isAfterEffectiveAddDropDeadline', () => {
  const period = (addDropEnd: string, timezone = 'Africa/Nairobi') => ({
    period_key: 'p',
    version: 1,
    timezone,
    registration_start: new Date('2026-01-01T00:00:00Z'),
    registration_end: new Date('2026-01-10T00:00:00Z'),
    add_drop_end: new Date(`${addDropEnd}T00:00:00Z`),
  });
  const build = (
    publications: { offering_id: string }[],
    periods: unknown[],
  ) => {
    const findFirst = jest.fn();
    periods.forEach((p) => findFirst.mockResolvedValueOnce(p));
    const tx = {
      tertiary_semester_links: {
        findFirst: async () => ({ semester_id: 'sem' }),
      },
      tertiary_offering_publications: {
        findMany: jest.fn().mockResolvedValue(
          publications.map((p) => ({
            ...p,
            period_key: 'p',
            period_version: 1,
          })),
        ),
      },
      tertiary_academic_period_versions: { findFirst },
    };
    return tx as unknown as Prisma.TransactionClient & typeof tx;
  };
  const input = (
    offeringIds: string[],
    now: string,
    semesterDeadline = '2026-02-01',
  ) => ({
    tenantId: 't-1',
    organizationId: 'org-1',
    offeringIds,
    semester: {
      id: 'sem',
      add_drop_deadline: new Date(`${semesterDeadline}T00:00:00Z`),
    },
    now: new Date(now),
  });

  it('is false for an empty offering set without reading', async () => {
    const tx = build([], []);
    await expect(
      isAfterEffectiveAddDropDeadline(tx, input([], '2026-03-01T00:00:00Z')),
    ).resolves.toBe(false);
    expect(tx.tertiary_offering_publications.findMany).not.toHaveBeenCalled();
  });

  it('reads publications and periods within the tenant and leaf school', async () => {
    const tx = build([{ offering_id: 'o1' }], [period('2026-02-01')]);
    await expect(
      isAfterEffectiveAddDropDeadline(
        tx,
        input(['o1', 'o1'], '2026-02-05T00:00:00Z'),
      ),
    ).resolves.toBe(true);
    expect(tx.tertiary_offering_publications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          organization_id: 'org-1',
          offering_id: { in: ['o1'] },
        },
        take: 1,
      }),
    );
    expect(tx.tertiary_academic_period_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          organization_id: 'org-1',
          period_key: 'p',
          version: 1,
        },
      }),
    );
  });

  it('denies by default when a bound period version is missing', async () => {
    const tx = build([{ offering_id: 'o1' }], [null]);
    await expect(
      isAfterEffectiveAddDropDeadline(
        tx,
        input(['o1'], '2026-09-01T00:00:00Z'),
      ),
    ).resolves.toBe(false);
  });

  it('is false on the inclusive last add/drop day', async () => {
    const tx = build([{ offering_id: 'o1' }], [period('2026-02-01')]);
    await expect(
      isAfterEffectiveAddDropDeadline(
        tx,
        input(['o1'], '2026-02-01T12:00:00Z'),
      ),
    ).resolves.toBe(false);
  });

  it('is false when the period timezone is unusable', async () => {
    const tx = build(
      [{ offering_id: 'o1' }],
      [period('2026-02-01', 'Not/AZone')],
    );
    await expect(
      isAfterEffectiveAddDropDeadline(
        tx,
        input(['o1'], '2026-09-01T00:00:00Z'),
      ),
    ).resolves.toBe(false);
  });

  it('judges unpublished offerings by the semester deadline', async () => {
    const past = build([{ offering_id: 'o1' }], [period('2026-02-01')]);
    await expect(
      isAfterEffectiveAddDropDeadline(
        past,
        input(['o1', 'o2'], '2026-02-05T00:00:00Z', '2026-02-03'),
      ),
    ).resolves.toBe(true);
    const open = build([{ offering_id: 'o1' }], [period('2026-02-01')]);
    await expect(
      isAfterEffectiveAddDropDeadline(
        open,
        input(['o1', 'o2'], '2026-02-05T00:00:00Z', '2026-02-10'),
      ),
    ).resolves.toBe(false);
  });
});
