import { recentTripsPage, todayTripsPage } from './transport-trip-page.helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-10-12'),
}));

function prismaWithTrips() {
  const findMany = jest.fn().mockResolvedValue([]);
  return { prisma: { transport_trips: { findMany } } as never, findMany };
}

describe('recentTripsPage', () => {
  it('pages the tenant trips newest first with a total order', async () => {
    const { prisma, findMany } = prismaWithTrips();
    await recentTripsPage(prisma, 'tenant-1', ['v-1'], 20, 3);
    const args = findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: 'tenant-1',
      vehicle_id: { in: ['v-1'] },
    });
    expect(args.orderBy).toEqual([{ trip_date: 'desc' }, { id: 'asc' }]);
    expect([args.take, args.skip]).toEqual([20, 40]);
  });

  it('clamps the page size to the 100 maximum', async () => {
    const { prisma, findMany } = prismaWithTrips();
    await recentTripsPage(prisma, 'tenant-1', ['v-1'], 5000, 2);
    expect([
      findMany.mock.calls[0][0].take,
      findMany.mock.calls[0][0].skip,
    ]).toEqual([100, 100]);
  });

  it('keeps an empty vehicle set empty rather than unrestricted', async () => {
    const { prisma, findMany } = prismaWithTrips();
    await recentTripsPage(prisma, 'tenant-1', [], 20, 1);
    expect(findMany.mock.calls[0][0].where.vehicle_id).toEqual({ in: [] });
  });
});

describe('todayTripsPage', () => {
  it('matches the tenant-local day as [day, day+1)', async () => {
    const { prisma, findMany } = prismaWithTrips();
    await todayTripsPage(prisma, 'tenant-1', ['v-1'], 10, 1);
    const args = findMany.mock.calls[0][0];
    expect(args.where.trip_date).toEqual({
      gte: new Date('2026-10-12T00:00:00.000Z'),
      lt: new Date('2026-10-13T00:00:00.000Z'),
    });
    expect(args.where.vehicle_id).toEqual({ in: ['v-1'] });
    expect(args.orderBy).toEqual([{ departure_time: 'asc' }, { id: 'asc' }]);
  });

  it('skips whole pages and clamps the size', async () => {
    const { prisma, findMany } = prismaWithTrips();
    await todayTripsPage(prisma, 'tenant-1', ['v-1'], 1000, 4);
    expect([
      findMany.mock.calls[0][0].take,
      findMany.mock.calls[0][0].skip,
    ]).toEqual([100, 300]);
  });
});
