import { resolveTenantTimezone } from './tenant-timezone.util';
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
});
