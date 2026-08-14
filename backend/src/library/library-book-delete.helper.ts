import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertNoActiveLibraryDependents } from './library-delete-guard';

/**
 * Hard-delete a never-used catalogue row without racing a new dependent.
 *
 * PostgreSQL child inserts take a parent-key lock for FK validation, while the
 * borrow and reservation services also update/lock this same book row. Holding
 * FOR UPDATE from the dependent checks through delete therefore linearizes all
 * outcomes: a dependent that commits first is counted and blocks deletion; a
 * delete that wins first removes the parent before a new child can commit.
 */
export async function deleteUnusedLibraryBook(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.library_books
      WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
    if (locked.length === 0) throw new NotFoundException('Book not found');

    await assertNoActiveLibraryDependents(
      tx as unknown as PrismaService,
      id,
      tenantId,
    );
    return tx.library_books.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  });
}
