import {
  resolveTenantTimezone,
  resolveTenantLocalDate,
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
