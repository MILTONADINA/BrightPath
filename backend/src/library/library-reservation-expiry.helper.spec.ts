import { double } from '../../test/support/test-double';
import { expireLibraryReservations } from './library-reservation-expiry.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * The expiry sweep names a school for every hold it releases. A legacy hold
 * with no school can never be released under a school predicate, so it must be
 * left out of both the tenant discovery and the per-tenant batch rather than
 * making the batch throw on every run.
 */
describe('expireLibraryReservations school predicate', () => {
  const TENANT = '20000000-0000-4000-8000-000000000001';

  function sweepWith() {
    const groupBy = jest.fn().mockResolvedValue([{ tenant_id: TENANT }]);
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = double<PrismaService>({
      library_reservations: { groupBy, findMany },
      $transaction: jest.fn(),
      // requireAppliedSchema probes nothing here: the helper under test is the
      // sweep's own queries.
    });
    return { prisma, groupBy, findMany };
  }

  it('excludes holds with no school from tenant discovery and from the tenant batch', async () => {
    const { prisma, groupBy, findMany } = sweepWith();
    const released = await expireLibraryReservations(prisma, new Date());
    expect(released).toBe(0);
    expect(groupBy.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ organization_id: { not: null } }),
    );
    expect(findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: { not: null },
      }),
    );
  });

  it('keeps sweeping later tenants when one tenant fails, then reports the failure', async () => {
    const BAD = '20000000-0000-4000-8000-0000000000aa';
    const findMany = jest.fn(
      async ({ where }: { where: { tenant_id: string } }) => {
        if (where.tenant_id === BAD) throw new Error('boom');
        return [];
      },
    );
    const prisma = double<PrismaService>({
      library_reservations: {
        groupBy: jest
          .fn()
          .mockResolvedValue([{ tenant_id: BAD }, { tenant_id: TENANT }]),
        findMany,
      },
      $transaction: jest.fn(),
    });
    await expect(expireLibraryReservations(prisma, new Date())).rejects.toThrow(
      'boom',
    );
    expect(findMany.mock.calls.map(([args]) => args.where.tenant_id)).toEqual([
      BAD,
      TENANT,
    ]);
  });
});
