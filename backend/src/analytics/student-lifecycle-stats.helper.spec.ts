import { PrismaService } from '../prisma/prisma.service';
import { studentLifecycleStats } from './student-lifecycle-stats.helper';

/**
 * The Analytics → Students tab used to render "850 students / +12 from last
 * month / 23 new enrollments / 5 withdrawals / 94.2% graduation rate" as
 * literals typed into the JSX, while the real overview it had already fetched
 * was destructured away. These are the figures that replaced them.
 */
describe('studentLifecycleStats', () => {
  const TENANT = 'tenant-1';
  // Mid-March, so the month boundaries are unambiguous.
  const NOW = new Date('2026-03-17T09:00:00.000Z');

  const prismaWith = (counts: number[]) => {
    const count = jest.fn();
    counts.forEach((n) => count.mockResolvedValueOnce(n));
    return {
      prisma: {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        tenant_settings: { findFirst: jest.fn().mockResolvedValue(null) },
        students: { count },
      } as unknown as PrismaService,
      count,
    };
  };

  const whereOf = (count: jest.Mock, call: number) =>
    count.mock.calls[call][0].where;

  it('counts intake and attrition for the current tenant-local month', async () => {
    const { prisma } = prismaWith([7, 2, 0, 0]);
    const res = await studentLifecycleStats(prisma, TENANT, NOW);
    expect(res.newEnrollments).toBe(7);
    expect(res.withdrawals).toBe(2);
  });

  // Nothing stops a future enrolment date being recorded — the DTO validates
  // the FORMAT only and the portal's date input has no `max` — so a `{ gte }`
  // with no upper bound counted next term's admissions in this month's intake,
  // and counted them again every month until they arrived.
  it('REGRESSION: bounds "this month" from ABOVE as well as below', async () => {
    const { prisma, count } = prismaWith([0, 0, 0, 0]);
    await studentLifecycleStats(prisma, TENANT, NOW);

    const march = new Date('2026-03-01T00:00:00.000Z');
    const april = new Date('2026-04-01T00:00:00.000Z');
    expect(whereOf(count, 0).enrollment_date).toEqual({
      gte: march,
      lt: april,
    });
    expect(whereOf(count, 1).withdrawal_date).toEqual({
      gte: march,
      lt: april,
    });
  });

  it('REGRESSION: a future-dated graduation cannot enter the rate numerator', async () => {
    const { prisma, count } = prismaWith([0, 0, 0, 0]);
    await studentLifecycleStats(prisma, TENANT, NOW);

    const april = new Date('2026-04-01T00:00:00.000Z');
    expect(whereOf(count, 2).graduation_date).toEqual({
      gte: new Date('2025-03-01T00:00:00.000Z'),
      lt: april,
    });
    expect(whereOf(count, 3).withdrawal_date.lt).toEqual(april);
  });

  it('reports the completion rate over the trailing twelve months', async () => {
    const { prisma } = prismaWith([0, 0, 30, 10]);
    const res = await studentLifecycleStats(prisma, TENANT, NOW);
    expect(res.completedCohort).toBe(40);
    expect(res.graduationRate).toBe(75);
  });

  it('says "we cannot tell" rather than 0% when no cohort has completed', async () => {
    const { prisma } = prismaWith([0, 0, 0, 0]);
    const res = await studentLifecycleStats(prisma, TENANT, NOW);
    // 0% would read as "nobody graduates here"; null renders as an em dash.
    expect(res.graduationRate).toBeNull();
    expect(res.completedCohort).toBe(0);
  });

  it('scopes every count by tenant and excludes soft-deleted students', async () => {
    const { prisma, count } = prismaWith([0, 0, 0, 0]);
    await studentLifecycleStats(prisma, TENANT, NOW);
    for (let i = 0; i < 4; i += 1) {
      expect(whereOf(count, i).tenant_id).toBe(TENANT);
      expect(whereOf(count, i).deleted_at).toBeNull();
    }
  });

  it('scopes every school-labelled lifecycle count by organization', async () => {
    const { prisma, count } = prismaWith([0, 0, 0, 0]);
    await studentLifecycleStats(prisma, TENANT, NOW, 'school-a');
    for (let i = 0; i < 4; i += 1) {
      expect(whereOf(count, i).organization_id).toBe('school-a');
    }
  });

  it('derives the month from the TENANT-local day, not the server instant', async () => {
    // 31 Dec 21:00 UTC is already 1 Jan in Nairobi (UTC+3), so the window must
    // be January's, not December's. enrollment_date is @db.Date — a calendar
    // day — so this is a real boundary, not a display detail.
    const { prisma, count } = prismaWith([0, 0, 0, 0]);
    (prisma.tenants.findUnique as jest.Mock).mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    await studentLifecycleStats(
      prisma,
      TENANT,
      new Date('2026-12-31T21:00:00.000Z'),
    );
    expect(whereOf(count, 0).enrollment_date.gte).toEqual(
      new Date('2027-01-01T00:00:00.000Z'),
    );
  });
});
