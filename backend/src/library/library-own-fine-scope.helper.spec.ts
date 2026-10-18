import type { PrismaService } from '../prisma/prisma.service';
import {
  OWN_BORROWER_ROW_CEILING,
  ownBorrowerFineWhere,
} from './library-own-fine-scope.helper';
import { double } from '../../test/support/test-double';

type FindMany = (args: {
  where: unknown;
  take: number;
  skip?: number;
  cursor?: { id: string };
}) => Promise<{ id: string; organization_id: string }[]>;

/** A table that serves keyset pages over `ids`, in id order, like Prisma. */
function table(ids: string[]) {
  const findMany = jest.fn<ReturnType<FindMany>, Parameters<FindMany>>(
    async ({ take, skip, cursor }) => {
      const sorted = [...ids].sort();
      const start = cursor ? sorted.indexOf(cursor.id) + (skip ?? 0) : 0;
      return sorted
        .slice(start, start + take)
        .map((id) => ({ id, organization_id: 'org-1' }));
    },
  );
  return { findMany };
}

const ids = (prefix: string, count: number) =>
  Array.from(
    { length: count },
    (_, i) => `${prefix}-${String(i).padStart(5, '0')}`,
  );

const actor = { tenantId: 'tenant-1', userId: 'user-1' };

function prismaWith(students: string[], staff: string[]) {
  const studentTable = table(students);
  const staffTable = table(staff);
  const prisma = double<PrismaService>({
    students: studentTable,
    staff: staffTable,
  });
  return { prisma, studentTable, staffTable };
}

describe('ownBorrowerFineWhere', () => {
  it('keeps every borrower row of a caller with more than 100 of them', async () => {
    const students = ids('s', 250);
    const staff = ids('t', 3);
    const { prisma } = prismaWith(students, staff);

    const where = await ownBorrowerFineWhere(prisma, actor);

    expect(where.OR[0]).toEqual({
      borrower_type: 'student',
      borrower_id: { in: students },
    });
    expect(where.OR[1]).toEqual({
      borrower_type: 'staff',
      borrower_id: { in: staff },
    });
  });

  it('reads a boundary of exactly 100 rows without losing or duplicating any', async () => {
    const students = ids('s', 100);
    const { prisma } = prismaWith(students, []);
    const where = await ownBorrowerFineWhere(prisma, actor);
    expect(where.OR[0].borrower_id.in).toEqual(students);
    expect(where.OR[1].borrower_id.in).toEqual([]);
  });

  it('confines every page to the caller, the tenant and live rows', async () => {
    const { prisma, studentTable, staffTable } = prismaWith(
      ids('s', 150),
      ids('t', 1),
    );
    await ownBorrowerFineWhere(prisma, actor);
    for (const [args] of studentTable.findMany.mock.calls) {
      expect(args.where).toEqual({
        profile_id: 'user-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
      });
    }
    for (const [args] of staffTable.findMany.mock.calls) {
      expect(args.where).toEqual({
        user_id: 'user-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
      });
    }
  });

  it('refuses rather than silently truncating past the ceiling', async () => {
    const { prisma } = prismaWith(ids('s', OWN_BORROWER_ROW_CEILING + 100), []);
    await expect(ownBorrowerFineWhere(prisma, actor)).rejects.toThrow(
      'Too many borrower records for one account',
    );
  });

  it('matches nothing for a caller with no borrower rows', async () => {
    const { prisma } = prismaWith([], []);
    const where = await ownBorrowerFineWhere(prisma, actor);
    expect(where.OR.map((clause) => clause.borrower_id.in)).toEqual([[], []]);
  });
});
