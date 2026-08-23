import { JssAssessmentsService } from './jss-assessments.service';

/**
 * INV-TIME-001/002 + INV-VERIFY-013 — `career_exploration_activities.date` is
 * `@db.Date` (schema.prisma `model career_exploration_activities`; baseline DDL
 * `"date" DATE NOT NULL`). A server-UTC instant is truncated by Postgres to the
 * UTC calendar day, which is the PREVIOUS day for a UTC+ tenant in its local
 * early morning. The sibling assessment write in the same service already
 * resolved the tenant-local day; this write did not.
 */
describe('JssAssessmentsService.createCareerActivity — tenant-local @db.Date', () => {
  const makePrisma = (timezone: string) => ({
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ id: 'u1', tenant_id: 't1' }),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone }) },
    career_exploration_activities: {
      create: jest
        .fn()
        .mockImplementation(({ data }: any) => Promise.resolve({ id: 'ca-1', ...data })), // prettier-ignore
    },
  });

  afterEach(() => jest.useRealTimers());

  it('stores the tenant calendar day for a UTC+3 tenant created after local midnight', async () => {
    // 2026-09-01T22:30:00Z is 2026-09-02 01:30 in Africa/Nairobi (UTC+3).
    jest.useFakeTimers({ now: new Date('2026-09-01T22:30:00.000Z') });
    const prisma = makePrisma('Africa/Nairobi');
    const service = new JssAssessmentsService(prisma as any);

    await service.createCareerActivity('u1', { name: 'Career Day' } as any);

    expect(prisma.career_exploration_activities.create.mock.calls[0][0].data.date) // prettier-ignore
      .toEqual(new Date('2026-09-02'));
  });

  it('stores the tenant calendar day for a UTC-1 tenant created before UTC midnight', async () => {
    // 2026-08-22T00:30:00Z is 2026-08-21 23:30 in Atlantic/Cape_Verde (UTC-1).
    jest.useFakeTimers({ now: new Date('2026-08-22T00:30:00.000Z') });
    const prisma = makePrisma('Atlantic/Cape_Verde');
    const service = new JssAssessmentsService(prisma as any);

    await service.createCareerActivity('u1', { name: 'Careers Fair' } as any);

    expect(prisma.career_exploration_activities.create.mock.calls[0][0].data.date) // prettier-ignore
      .toEqual(new Date('2026-08-21'));
  });

  it('still honours an explicit activity_date', async () => {
    const prisma = makePrisma('Africa/Nairobi');
    const service = new JssAssessmentsService(prisma as any);

    await service.createCareerActivity('u1', {
      name: 'Career Day',
      activity_date: '2026-05-01',
    } as any);

    expect(prisma.career_exploration_activities.create.mock.calls[0][0].data.date) // prettier-ignore
      .toEqual(new Date('2026-05-01'));
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });
});
