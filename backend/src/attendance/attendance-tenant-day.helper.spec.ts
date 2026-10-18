import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';

/**
 * R113-37: the DTO validator now admits one day past UTC-today so a UTC+
 * tenant's legitimate local "today" is not 400'd (and the marks silently
 * dropped rather than queued). That widening is only safe because the REAL
 * bound is enforced here, against the tenant's own calendar.
 */
describe('assertNotFutureTenantDay', () => {
  const TENANT = 'tenant-1';
  let findUnique: jest.Mock;
  let prisma: PrismaService;

  const withTimezone = (timezone: string | null) => {
    findUnique = jest.fn().mockResolvedValue(timezone ? { timezone } : null);
    prisma = { tenants: { findUnique } } as unknown as PrismaService;
  };

  const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

  afterEach(() => jest.useRealTimers());

  describe('a UTC+3 tenant just past local midnight (UTC is still yesterday)', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-03-20T22:00:00Z'));
      withTimezone('Africa/Nairobi');
    });

    // The exact case that was breaking: UTC-today is 2026-03-20 but the school
    // day in Nairobi is already 2026-03-21, and that is what the client sends.
    it("accepts the tenant's local today even though UTC is a day behind", async () => {
      await expect(
        assertNotFutureTenantDay(prisma, TENANT, day('2026-03-21')),
      ).resolves.toBeUndefined();
      expect(findUnique).toHaveBeenCalledWith({
        where: { id: TENANT },
        select: { timezone: true },
      });
    });

    it('accepts a past day', async () => {
      await expect(
        assertNotFutureTenantDay(prisma, TENANT, day('2026-03-19')),
      ).resolves.toBeUndefined();
    });

    // The day the widened DTO bound now lets through: it is +1 UTC day but
    // still genuinely tomorrow for this tenant, so it must not be written.
    it("rejects the day after the tenant's own today", async () => {
      await expect(
        assertNotFutureTenantDay(prisma, TENANT, day('2026-03-22')),
      ).rejects.toThrow(DomainException);
    });
  });

  describe('a UTC-offset tenant where UTC has already rolled over', () => {
    beforeEach(() => {
      // 2026-03-21 00:30 UTC → still 2026-03-20 23:30 in Cabo Verde (UTC-1).
      jest.useFakeTimers().setSystemTime(new Date('2026-03-21T00:30:00Z'));
      withTimezone('Atlantic/Cape_Verde');
    });

    it("rejects UTC-today when it is still tomorrow on the tenant's calendar", async () => {
      await expect(
        assertNotFutureTenantDay(prisma, TENANT, day('2026-03-21')),
      ).rejects.toThrow('Attendance cannot be marked for a future date');
    });

    it("accepts the tenant's local today", async () => {
      await expect(
        assertNotFutureTenantDay(prisma, TENANT, day('2026-03-20')),
      ).resolves.toBeUndefined();
    });
  });

  it('carries a 400-mapped ATTENDANCE.DATE.INVALID code and both days', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-20T09:00:00Z'));
    withTimezone('Africa/Nairobi');

    const error = await assertNotFutureTenantDay(
      prisma,
      TENANT,
      day('2026-03-25'),
    ).catch((e: DomainException) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_DATE_INVALID,
    );
    expect((error as DomainException).getStatus()).toBe(400);
    expect((error as DomainException).details).toEqual({
      date: '2026-03-25',
      tenantToday: '2026-03-20',
    });
  });

  // resolveTenantTimezone falls back to UTC when no tenant row exists; the
  // guard must still hold rather than becoming a no-op.
  it('falls back to UTC when the tenant row is missing', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-20T09:00:00Z'));
    withTimezone(null);

    await expect(
      assertNotFutureTenantDay(prisma, TENANT, day('2026-03-20')),
    ).resolves.toBeUndefined();
    await expect(
      assertNotFutureTenantDay(prisma, TENANT, day('2026-03-21')),
    ).rejects.toThrow(DomainException);
  });
});
