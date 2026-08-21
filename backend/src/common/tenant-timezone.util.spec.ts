import {
  resolveTenantTimezone,
  resolveTenantLocalDate,
  tenantLocalMonthBounds,
  tenantWallClockToUtc,
} from './tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';

describe('resolveTenantTimezone (R70-09)', () => {
  it('returns the tenant timezone when the tenant row has one', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    } as unknown as PrismaService;

    expect(await resolveTenantTimezone(prisma, 't1')).toBe('Africa/Nairobi');
  });

  it('falls back to UTC when the tenant row is missing or has no timezone', async () => {
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;

    expect(await resolveTenantTimezone(prisma, 'missing')).toBe('UTC');
  });

  it('falls back to UTC when the stored timezone is not a valid IANA zone', async () => {
    // A bogus value persisted before DTO validation must not reach Intl and
    // throw Range.Error downstream — resolveTenantTimezone normalizes to UTC.
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Foo/Bar' }),
      },
    } as unknown as PrismaService;

    expect(await resolveTenantTimezone(prisma, 't1')).toBe('UTC');
  });
});

describe('resolveTenantLocalDate (R75 @db.Date)', () => {
  it('returns the tenant-LOCAL calendar date, not the UTC day, near midnight', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    } as unknown as PrismaService;

    // 23:30 UTC on 2026-06-15 is 02:30 on 2026-06-16 in EAT (UTC+3).
    const at = new Date('2026-06-15T23:30:00.000Z');
    expect(await resolveTenantLocalDate(prisma, 't1', at)).toBe('2026-06-16');
  });

  it('falls back to the UTC calendar date when the tenant has no timezone', async () => {
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;

    const at = new Date('2026-06-15T23:30:00.000Z');
    expect(await resolveTenantLocalDate(prisma, 'missing', at)).toBe(
      '2026-06-15',
    );
  });
});

describe('tenantWallClockToUtc (R120-25, INV-TIME-001)', () => {
  it('reads an offset-less wall clock in the TENANT zone, not the runtime zone', () => {
    // ECMAScript parses a date-TIME with no offset in the RUNTIME's local zone.
    // On Vercel (UTC) `new Date('2026-09-01T15:30')` was 15:30Z, so a Nairobi
    // coach's 3:30 PM kickoff re-rendered as 6:30 PM.
    expect(
      tenantWallClockToUtc('Africa/Nairobi', '2026-09-01T15:30').toISOString(),
    ).toBe('2026-09-01T12:30:00.000Z');
    expect(
      tenantWallClockToUtc('Africa/Lagos', '2026-09-01T15:30').toISOString(),
    ).toBe('2026-09-01T14:30:00.000Z');
  });

  it('accepts seconds and a space separator', () => {
    expect(
      tenantWallClockToUtc(
        'Africa/Nairobi',
        '2026-09-01T15:30:45',
      ).toISOString(),
    ).toBe('2026-09-01T12:30:45.000Z');
    expect(
      tenantWallClockToUtc('Africa/Nairobi', '2026-09-01 15:30').toISOString(),
    ).toBe('2026-09-01T12:30:00.000Z');
  });

  it('honours a string that already names an instant', () => {
    // A `Z` or `±HH:MM` string is absolute; re-interpreting it would move it.
    expect(
      tenantWallClockToUtc(
        'Africa/Nairobi',
        '2026-09-01T15:30:00Z',
      ).toISOString(),
    ).toBe('2026-09-01T15:30:00.000Z');
    expect(
      tenantWallClockToUtc(
        'Africa/Nairobi',
        '2026-09-01T15:30:00+03:00',
      ).toISOString(),
    ).toBe('2026-09-01T12:30:00.000Z');
  });

  it('derives the offset at the given instant, so a DST zone shifts with the season', () => {
    expect(
      tenantWallClockToUtc('Europe/London', '2026-01-15T12:00').toISOString(),
    ).toBe('2026-01-15T12:00:00.000Z'); // GMT
    expect(
      tenantWallClockToUtc('Europe/London', '2026-07-15T12:00').toISOString(),
    ).toBe('2026-07-15T11:00:00.000Z'); // BST
  });

  it('falls back to UTC on an unusable zone rather than throwing into a write path', () => {
    expect(
      tenantWallClockToUtc('Foo/Bar', '2026-09-01T15:30').toISOString(),
    ).toBe('2026-09-01T15:30:00.000Z');
  });
});

describe('tenantLocalMonthBounds (R120-26 / R120-27, INV-TIME-001)', () => {
  const prismaWith = (timezone: string | null) =>
    ({
      tenants: {
        findUnique: jest.fn().mockResolvedValue(timezone ? { timezone } : null),
      },
    }) as unknown as PrismaService;

  it('returns the TENANT-local month at UTC midnight on every bound', async () => {
    // 21:30 UTC on 31 Aug is already 00:30 on 1 Sep in EAT, so September.
    const b = await tenantLocalMonthBounds(
      prismaWith('Africa/Nairobi'),
      't1',
      new Date('2026-08-31T21:30:00.000Z'),
    );
    expect(b.monthStart.toISOString()).toBe('2026-09-01T00:00:00.000Z');
    expect(b.monthEnd.toISOString()).toBe('2026-09-30T00:00:00.000Z');
    expect(b.nextMonthStart.toISOString()).toBe('2026-10-01T00:00:00.000Z');
    expect(b.prevMonthStart.toISOString()).toBe('2026-08-01T00:00:00.000Z');
  });

  it('never overflows a 31-day month into the next one', async () => {
    const b = await tenantLocalMonthBounds(
      prismaWith('UTC'),
      't1',
      new Date('2026-01-31T12:00:00.000Z'),
    );
    expect(b.monthStart.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(b.monthEnd.toISOString()).toBe('2026-01-31T00:00:00.000Z');
  });

  it('rolls the year over on both sides of January', async () => {
    const b = await tenantLocalMonthBounds(
      prismaWith('UTC'),
      't1',
      new Date('2026-01-10T00:00:00.000Z'),
    );
    expect(b.prevMonthStart.toISOString()).toBe('2025-12-01T00:00:00.000Z');
    expect(b.nextMonthStart.toISOString()).toBe('2026-02-01T00:00:00.000Z');
  });

  it('handles a leap February end-of-month', async () => {
    const b = await tenantLocalMonthBounds(
      prismaWith('UTC'),
      't1',
      new Date('2028-02-10T00:00:00.000Z'),
    );
    expect(b.monthEnd.toISOString()).toBe('2028-02-29T00:00:00.000Z');
  });
});
