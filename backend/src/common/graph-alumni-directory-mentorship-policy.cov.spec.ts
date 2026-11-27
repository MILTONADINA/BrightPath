import {
  activeGrantedFields,
  matchesDirectoryFilters,
  measureCollectable,
  MENTORSHIP_MEASURE_KINDS,
} from './graph-alumni-directory-mentorship-policy-helper';

const AT = new Date('2026-06-01T00:00:00Z');
const grant = (over: Record<string, unknown> = {}) =>
  ({
    field: 'EMPLOYER',
    audience: 'ALUMNI',
    purpose: 'NETWORKING',
    windowStart: new Date('2026-01-01T00:00:00Z'),
    windowEnd: null,
    revokedAt: null,
    ...over,
  }) as never;

describe('alumni directory and mentorship policy coverage gaps', () => {
  it('excludes grants that have not started or have already ended', () => {
    const grants = [
      grant({ field: 'FUTURE', windowStart: new Date('2027-01-01T00:00:00Z') }),
      grant({ field: 'ENDED', windowEnd: new Date('2026-05-01T00:00:00Z') }),
      grant({ field: 'REVOKED', revokedAt: new Date('2026-05-01T00:00:00Z') }),
      grant({ field: 'CURRENT' }),
    ];
    expect([
      ...activeGrantedFields(
        grants,
        'ALUMNI' as never,
        'NETWORKING' as never,
        AT,
      ),
    ]).toEqual(['CURRENT']);
  });

  it('ignores empty filters and never matches a granted field whose value is missing', () => {
    const granted = new Set(['EMPLOYER', 'CITY']) as never;
    expect(
      matchesDirectoryFilters({ EMPLOYER: 'Acme' } as never, granted, {
        CITY: [],
        EMPLOYER: undefined,
      } as never),
    ).toBe(true);
    expect(
      matchesDirectoryFilters({ CITY: null } as never, granted, {
        CITY: ['Nairobi'],
      } as never),
    ).toBe(false);
    expect(
      matchesDirectoryFilters({} as never, granted, {
        CITY: ['Nairobi'],
      } as never),
    ).toBe(false);
    expect(
      matchesDirectoryFilters({ CITY: ' NAIROBI ' } as never, granted, {
        CITY: ['nairobi'],
      } as never),
    ).toBe(true);
  });

  it('collects a measure only inside the inventory window', () => {
    const kind = MENTORSHIP_MEASURE_KINDS[0];
    const inv = (over: Record<string, unknown> = {}) => ({
      measureKinds: [kind],
      approvedAt: new Date('2026-01-01T00:00:00Z'),
      effectiveFrom: new Date('2026-02-01T00:00:00Z'),
      effectiveTo: null,
      killSwitch: false,
      ...over,
    });
    expect(measureCollectable(inv(), kind, AT)).toBe(true);
    expect(
      measureCollectable(
        inv({ effectiveFrom: new Date('2027-01-01T00:00:00Z') }),
        kind,
        AT,
      ),
    ).toBe(false);
    expect(
      measureCollectable(
        inv({ effectiveTo: new Date('2026-05-01T00:00:00Z') }),
        kind,
        AT,
      ),
    ).toBe(false);
    expect(measureCollectable(inv({ measureKinds: [] }), kind, AT)).toBe(false);
  });
});
