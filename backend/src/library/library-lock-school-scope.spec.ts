import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { deleteUnusedLibraryBook } from './library-book-delete.helper';
import { updateLibraryBookWithStock } from './library.helpers';

/**
 * The book row lock is school-scoped: a school-bound caller never takes a
 * FOR UPDATE on (nor waits behind) another school's book.
 */
describe('library book row lock is school-scoped', () => {
  const BOOK = '11111111-1111-4111-8111-111111111111';
  const TENANT = '22222222-2222-4222-8222-222222222222';
  const SCHOOL_A = '33333333-3333-4333-8333-333333333333';

  function lockCapture() {
    const locks: Prisma.Sql[] = [];
    const tx = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) => {
        locks.push(query);
        return [];
      }),
    };
    const prisma: PrismaService = Object.create(PrismaService.prototype);
    Object.defineProperty(prisma, '$transaction', {
      value: async (work: (client: typeof tx) => Promise<unknown>) => work(tx),
    });
    return { prisma, locks };
  }

  it('delete locks only within the caller schools', async () => {
    const { prisma, locks } = lockCapture();
    await expect(
      deleteUnusedLibraryBook(prisma, BOOK, TENANT, {
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      }),
    ).rejects.toThrow('Book not found');
    expect(locks[0].sql).toContain('organization_id = ANY(');
    expect(locks[0].values).toContainEqual([SCHOOL_A]);
  });

  it('update locks only within the caller schools', async () => {
    const { prisma, locks } = lockCapture();
    await expect(
      updateLibraryBookWithStock(
        prisma,
        BOOK,
        TENANT,
        { tenantWide: false, organizationIds: [SCHOOL_A] },
        { title: 'x' },
      ),
    ).rejects.toThrow('Book not found');
    expect(locks[0].sql).toContain('organization_id = ANY(');
    expect(locks[0].values).toContainEqual([SCHOOL_A]);
  });

  it('a tenant-wide caller keeps the tenant-only lock', async () => {
    const { prisma, locks } = lockCapture();
    await expect(
      deleteUnusedLibraryBook(prisma, BOOK, TENANT, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toThrow('Book not found');
    expect(locks[0].sql).not.toContain('organization_id = ANY(');
  });
});
