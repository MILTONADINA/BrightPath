import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Minimal Prisma surface needed to resolve a borrower against a tenant. Both the
 * top-level PrismaService and a $transaction client satisfy this, so callers can
 * validate inside or outside a transaction.
 */
export type BorrowerClient = Pick<
  Prisma.TransactionClient,
  'students' | 'staff'
>;

/**
 * R9-05: Tenant guard for the client-supplied library borrower FK.
 *
 * The DB role bypasses RLS and a bare FK only needs the row to exist in SOME
 * tenant, so a tenant-A librarian could otherwise record a borrowing/reservation
 * against a tenant-B student/staff id — the row would be stamped tenant_id=A yet
 * reference a foreign borrower (cross-tenant referential corruption / dangling
 * FK). Confirm the borrower belongs to the caller's tenant (404 on miss) BEFORE
 * the write, resolving against the correct table for the borrower_type, mirroring
 * boarding-exeat's assertStudentInTenant pattern.
 */
export async function assertBorrowerInTenant(
  client: BorrowerClient,
  borrowerId: string,
  tenantId: string,
  borrowerType: 'student' | 'staff',
): Promise<void> {
  const borrower =
    borrowerType === 'staff'
      ? await client.staff.findFirst({
          where: { id: borrowerId, tenant_id: tenantId, deleted_at: null },
          select: { id: true },
        })
      : await client.students.findFirst({
          where: { id: borrowerId, tenant_id: tenantId, deleted_at: null },
          select: { id: true },
        });
  if (!borrower) throw new NotFoundException('Borrower not found');
}

/**
 * R86 race-safe active-reservation upsert.
 *
 * The bare findFirst-then-create had a TOCTOU window — two concurrent
 * reservations (double-click / retry) could both miss the pre-check and
 * double-insert an active reservation. This wraps find+create in a
 * $transaction and catches P2002 from the partial unique index proposed in
 * docs/audit/proposed-migrations/r86_assignment_unique_indexes.sql, returning
 * the existing active row idempotently. Mirrors tvet-unit-instructor.assign().
 *
 * Extracted to a helper to keep LibraryCirculationService under the 200-line
 * service limit.
 */
export async function findOrCreateActiveReservation(
  prisma: PrismaService,
  args: { bookId: string; studentId: string; tenantId: string },
) {
  const find = () =>
    prisma.library_reservations.findFirst({
      where: {
        book_id: args.bookId,
        student_id: args.studentId,
        status: 'active',
        tenant_id: args.tenantId,
      },
    });
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.library_reservations.findFirst({
        where: {
          book_id: args.bookId,
          student_id: args.studentId,
          status: 'active',
          tenant_id: args.tenantId,
        },
      });
      if (existing) return existing;
      return tx.library_reservations.create({
        data: {
          book_id: args.bookId,
          student_id: args.studentId,
          status: 'active',
          expiry_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          tenant_id: args.tenantId,
        },
      });
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      // Lost the race: a concurrent tx created the active reservation first.
      return find();
    }
    throw err;
  }
}
