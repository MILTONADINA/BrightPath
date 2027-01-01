import type { Prisma } from '@prisma/client';
import {
  localDateIn,
  resolveRegistrationWindow,
  type RegistrationWindowPhase,
} from './university-registration-period-window.helper';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';

/*
 * FR-003 / FR-002 / BP-BLUEPRINT-0505-001: the effective registration window is
 * the exact period version every published offering is bound to, judged as a
 * calendar date in the period's stored timezone with inclusive ends; only when no
 * requested offering is published does the legacy semester window decide.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const PERIOD = 'tertiary-2026-s1';
const SEMESTER = {
  id: 'semester-a',
  registration_start: new Date('2026-11-01'),
  add_drop_deadline: new Date('2026-11-20'),
};

const publication = (offeringId: string, version = 1, school = SCHOOL) => ({
  tenant_id: TENANT,
  organization_id: school,
  offering_id: offeringId,
  period_key: PERIOD,
  period_version: version,
});

const period = (over: Record<string, unknown> = {}) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  period_key: PERIOD,
  version: 1,
  timezone: 'Africa/Nairobi',
  registration_start: new Date('2026-11-01'),
  registration_end: new Date('2026-11-30'),
  add_drop_end: new Date('2026-12-07'),
  ...over,
});

function tables(over: Partial<Tables> = {}): Tables {
  return {
    tertiary_semester_links: [
      { tenant_id: TENANT, organization_id: SCHOOL, semester_id: SEMESTER.id },
    ],
    tertiary_offering_publications: [
      publication('off-a'),
      publication('off-b'),
    ],
    tertiary_academic_period_versions: [period()],
    ...over,
  };
}

function resolve(
  t: Tables,
  now: string,
  phase: RegistrationWindowPhase = 'registration',
  semester: typeof SEMESTER | null = SEMESTER,
  offeringIds = ['off-a', 'off-b'],
) {
  const tx = buildTertiaryPrisma(t) as unknown as Prisma.TransactionClient;
  return resolveRegistrationWindow(tx, {
    tenantId: TENANT,
    organizationId: SCHOOL,
    offeringIds,
    semester,
    phase,
    now: new Date(now),
  });
}

describe('FR-003 effective period window (university-registration-period-window.helper)', () => {
  it.each([OTHER_SCHOOL, null])(
    'J094-AC2 closes an unpublished offering for a semester linked to %s',
    async (school) => {
      const t = tables({
        tertiary_offering_publications: [],
        tertiary_semester_links: school
          ? [
              {
                tenant_id: TENANT,
                organization_id: school,
                semester_id: SEMESTER.id,
              },
            ]
          : [],
      });
      expect((await resolve(t, '2026-11-15T09:00:00Z')).open).toBe(false);
    },
  );
  it('FR-003 an instant inside registration_start..registration_end of the bound period version is open', async () => {
    expect(await resolve(tables(), '2026-11-15T09:00:00Z')).toEqual({
      open: true,
      source: 'period_version',
      periodKey: PERIOD,
      periodVersion: 1,
    });
  });

  it('FR-003 the end date is inclusive and judged in the period timezone, not UTC', async () => {
    // 2026-11-30T20:30Z is 23:30 on 30 Nov in Nairobi (UTC+3): still the last day.
    expect((await resolve(tables(), '2026-11-30T20:30:00Z')).open).toBe(true);
    // 2026-11-30T21:30Z is 00:30 on 1 Dec in Nairobi: the registration window has closed.
    expect((await resolve(tables(), '2026-11-30T21:30:00Z')).open).toBe(false);
    // The same instant in a UTC period is still 30 Nov and open.
    const utc = tables({
      tertiary_academic_period_versions: [period({ timezone: 'UTC' })],
    });
    expect((await resolve(utc, '2026-11-30T21:30:00Z')).open).toBe(true);
  });

  it('FR-003 the start date is inclusive in the period timezone', async () => {
    // 2026-10-31T21:30Z is 00:30 on 1 Nov in Nairobi.
    expect((await resolve(tables(), '2026-10-31T21:30:00Z')).open).toBe(true);
    expect((await resolve(tables(), '2026-10-31T20:30:00Z')).open).toBe(false);
  });

  it('FR-003 the add_drop phase runs to add_drop_end', async () => {
    expect(
      (await resolve(tables(), '2026-12-05T09:00:00Z', 'registration')).open,
    ).toBe(false);
    expect(
      (await resolve(tables(), '2026-12-05T09:00:00Z', 'add_drop')).open,
    ).toBe(true);
    expect(
      (await resolve(tables(), '2026-12-08T09:00:00Z', 'add_drop')).open,
    ).toBe(false);
  });

  it('FR-003 offerings bound to different period versions are closed', async () => {
    const t = tables({
      tertiary_offering_publications: [
        publication('off-a', 1),
        publication('off-b', 2),
      ],
      tertiary_academic_period_versions: [period(), period({ version: 2 })],
    });
    expect(await resolve(t, '2026-11-15T09:00:00Z')).toEqual({
      open: false,
      source: 'period_version',
      periodKey: null,
      periodVersion: null,
    });
  });

  it('FR-003 a mix of published and unpublished offerings is closed (deny by default)', async () => {
    const t = tables({
      tertiary_offering_publications: [publication('off-a')],
    });
    expect((await resolve(t, '2026-11-15T09:00:00Z')).open).toBe(false);
  });

  it('FR-003 the exact period version is read, never a newer or another school version', async () => {
    const missing = tables({
      tertiary_academic_period_versions: [
        period({ version: 2 }),
        period({ organization_id: OTHER_SCHOOL }),
      ],
    });
    expect(await resolve(missing, '2026-11-15T09:00:00Z')).toEqual({
      open: false,
      source: 'period_version',
      periodKey: PERIOD,
      periodVersion: 1,
    });
  });

  it('FR-003 a publication of another school does not bind the offering', async () => {
    const t = tables({
      tertiary_offering_publications: [
        publication('off-a', 1, OTHER_SCHOOL),
        publication('off-b', 1, OTHER_SCHOOL),
      ],
    });
    expect((await resolve(t, '2026-11-25T09:00:00Z')).source).toBe('semester');
  });

  it('FR-003 an unknown period timezone keeps the window closed', async () => {
    const t = tables({
      tertiary_academic_period_versions: [period({ timezone: 'Mars/Olympus' })],
    });
    expect((await resolve(t, '2026-11-15T09:00:00Z')).open).toBe(false);
    expect(localDateIn(new Date(), 'Mars/Olympus')).toBeNull();
  });

  it('FR-003 with no published offering the legacy semester window decides; no semester is closed', async () => {
    const t = tables({ tertiary_offering_publications: [] });
    expect(await resolve(t, '2026-11-15T09:00:00Z')).toEqual({
      open: true,
      source: 'semester',
      periodKey: null,
      periodVersion: null,
    });
    expect((await resolve(t, '2026-11-25T09:00:00Z')).open).toBe(false);
    expect(
      await resolve(t, '2026-11-15T09:00:00Z', 'registration', null),
    ).toEqual({
      open: false,
      source: 'semester',
      periodKey: null,
      periodVersion: null,
    });
  });
});
