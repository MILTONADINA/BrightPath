import {
  civilDayOf,
  resolveSchoolCalendarVersion,
  scopedCalendarVersions,
  type SchoolCalendarVersionRow,
} from './school-calendar-version.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const OTHER_TENANT = '00000000-0000-4000-8000-0000000000a2';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const OTHER_SCHOOL = '00000000-0000-4000-8000-0000000000b2';

const rows: SchoolCalendarVersionRow[] = [
  {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: 1,
    effective_from: new Date('2026-01-05T00:00:00.000Z'),
  },
  {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: 2,
    effective_from: '2026-05-04',
  },
  {
    tenant_id: TENANT,
    organization_id: OTHER_SCHOOL,
    version: 9,
    effective_from: '2026-02-01',
  },
  {
    tenant_id: OTHER_TENANT,
    organization_id: SCHOOL,
    version: 7,
    effective_from: '2026-02-01',
  },
];

const scope = { tenantId: TENANT, organizationId: SCHOOL };

describe('FR-012 BP-TENANT-CONFIG-VERSION-AC-001 versioned school calendar', () => {
  it('a historical school day keeps the calendar version effective then', () => {
    expect(resolveSchoolCalendarVersion(scope, '2026-03-10', rows)).toEqual({
      version: 1,
      effective_from: '2026-01-05',
    });
    expect(resolveSchoolCalendarVersion(scope, '2026-05-04', rows)).toEqual({
      version: 2,
      effective_from: '2026-05-04',
    });
    expect(resolveSchoolCalendarVersion(scope, '2025-12-31', rows)).toBeNull();
  });

  it('missing tenant or school scope selects no version', () => {
    expect(
      resolveSchoolCalendarVersion(
        { tenantId: null, organizationId: SCHOOL },
        '2026-03-10',
        rows,
      ),
    ).toBeNull();
    expect(
      resolveSchoolCalendarVersion(
        { tenantId: TENANT, organizationId: undefined },
        '2026-03-10',
        rows,
      ),
    ).toBeNull();
    expect(
      scopedCalendarVersions({ tenantId: '', organizationId: SCHOOL }, rows),
    ).toEqual([]);
  });

  it('never picks a version from another tenant or another school', () => {
    expect(scopedCalendarVersions(scope, rows).map((v) => v.version)).toEqual([
      1, 2,
    ]);
    expect(
      resolveSchoolCalendarVersion(scope, '2026-02-15', rows)?.version,
    ).toBe(1);
  });

  it('a same-day tie resolves to the highest version', () => {
    const tie: SchoolCalendarVersionRow[] = [
      ...rows,
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 3,
        effective_from: '2026-05-04',
      },
    ];
    expect(
      resolveSchoolCalendarVersion(scope, '2026-06-01', tie)?.version,
    ).toBe(3);
  });

  it('reads @db.Date as a UTC civil day, never a host-local day', () => {
    expect(civilDayOf(new Date('2026-03-10T00:00:00.000Z'))).toBe('2026-03-10');
    expect(
      resolveSchoolCalendarVersion(
        scope,
        new Date('2026-05-04T00:00:00.000Z'),
        rows,
      )?.version,
    ).toBe(2);
    expect(() => civilDayOf('2026-03-10T00:00:00Z')).toThrow(
      'not a civil date',
    );
    expect(() => civilDayOf(new Date('invalid'))).toThrow('not a civil date');
  });

  it('does not mutate the input rows (history is append-only)', () => {
    const snapshot = JSON.stringify(rows);
    resolveSchoolCalendarVersion(scope, '2026-06-01', rows);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });
});
