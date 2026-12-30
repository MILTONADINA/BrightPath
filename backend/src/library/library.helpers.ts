import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { auditLibraryMutation } from './library-audit.helper';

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
 * Lock and re-check the polymorphic borrower immediately before allocation.
 *
 * library_borrowings.borrower_id has no student/staff FK. A plain live-row read
 * can therefore pass, then soft-delete/offboarding can commit before the loan
 * or hold INSERT, leaving an active allocation for a withdrawn person. The
 * matching lifecycle update also locks this row, so FOR UPDATE linearizes the
 * two outcomes: withdrawal wins and this rejects, or allocation commits first.
 */
export async function lockLiveLibraryBorrower(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  borrowerId: string,
  tenantId: string,
  borrowerType: 'student' | 'staff',
  organizationId: string,
): Promise<void> {
  const rows =
    borrowerType === 'staff'
      ? await client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM public.staff
          WHERE id = ${borrowerId}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND organization_id = ${organizationId}::uuid
            AND deleted_at IS NULL
          FOR UPDATE
        `)
      : await client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM public.students
          WHERE id = ${borrowerId}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND organization_id = ${organizationId}::uuid
            AND deleted_at IS NULL
          FOR UPDATE
        `);
  if (rows.length === 0) throw new NotFoundException('Borrower not found');
}

/**
 * Apply a locked title edit and retire its live holds in the same transaction.
 *
 * An active reservation otherwise survives `is_active=false` forever even
 * though the title can no longer be borrowed. Cancelling before the book write
 * is safe because both changes roll back together, and the caller already holds
 * the same title-row lock that reservation creation takes.
 */
export async function applyBookUpdate(
  client: Prisma.TransactionClient,
  id: string,
  tenantId: string,
  data: Prisma.library_booksUncheckedUpdateInput,
) {
  if (data.is_active === false) {
    const now = new Date();
    await client.library_reservations.updateMany({
      where: { book_id: id, tenant_id: tenantId, status: 'active' },
      data: { status: 'cancelled', updated_at: now },
    });
  }
  return client.library_books.update({
    where: { id, tenant_id: tenantId },
    data,
  });
}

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
 * Retired/lost titles must not accept a hold that can never be fulfilled.
 * Reservations intentionally remain allowed at zero availability (that is
 * their purpose), so this guard checks only the title's active state.
 */
export function assertBookReservable(
  book: { is_active?: boolean | null } | null,
): asserts book is { is_active?: boolean | null } {
  if (!book) throw new NotFoundException('Book not found');
  if (book.is_active === false) {
    throw new BadRequestException(
      'This title has been retired and cannot be reserved',
    );
  }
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
 * The equivalent index is applied by
 * supabase/migrations/20260718040000_library_reservations_active_unique_index.sql.
 *
 * Extracted to a helper to keep LibraryCirculationService under the 200-line
 * service limit.
 */
export async function findOrCreateActiveReservation(
  prisma: PrismaService,
  args: {
    bookId: string;
    studentId: string;
    tenantId: string;
    organizationId: string;
    actorUserId: string;
  },
) {
  const find = () =>
    prisma.library_reservations.findFirst({
      where: {
        book_id: args.bookId,
        student_id: args.studentId,
        status: 'active',
        expiry_date: { gt: new Date() },
        tenant_id: args.tenantId,
      },
    });
  try {
    return await prisma.$transaction(async (tx) => {
      // Borrower→book is the global allocation lock order. If student withdrawal
      // committed after the earlier authz read, this definitive live-row lock
      // now rejects before any reservation row can be written.
      await lockLiveLibraryBorrower(
        tx,
        args.studentId,
        args.tenantId,
        'student',
        args.organizationId,
      );
      const now = new Date();
      // Lock and re-check in THIS transaction. A pre-transaction read could see
      // active, then an admin could retire the title before this INSERT, leaving
      // a brand-new hold that can never be fulfilled. updateBook takes this same
      // row lock and cancels existing active holds when retirement wins.
      const lockedBook = await tx.$queryRaw<
        Array<{ is_active: boolean | null }>
      >(Prisma.sql`
        SELECT is_active FROM public.library_books
        WHERE id = ${args.bookId}::uuid AND tenant_id = ${args.tenantId}::uuid
          AND organization_id = ${args.organizationId}::uuid
        FOR UPDATE
      `);
      assertBookReservable(lockedBook[0] ?? null);

      // No expiry worker exists. Without this transition the partial unique
      // index still sees a seven-day-old row as active, so every later reserve
      // returns that expired hold forever instead of creating a fresh one.
      await tx.library_reservations.updateMany({
        where: {
          book_id: args.bookId,
          student_id: args.studentId,
          status: 'active',
          expiry_date: { lte: now },
          tenant_id: args.tenantId,
        },
        data: { status: 'expired', updated_at: now },
      });
      const existing = await tx.library_reservations.findFirst({
        where: {
          book_id: args.bookId,
          student_id: args.studentId,
          status: 'active',
          expiry_date: { gt: now },
          tenant_id: args.tenantId,
        },
      });
      if (existing) return existing;
      const created = await tx.library_reservations.create({
        data: {
          book_id: args.bookId,
          student_id: args.studentId,
          status: 'active',
          expiry_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          tenant_id: args.tenantId,
        },
      });
      await auditLibraryMutation(tx, {
        tenantId: args.tenantId,
        actorUserId: args.actorUserId,
        schoolId: args.organizationId,
        action: 'CREATE',
        resourceType: 'LibraryReservation',
        resourceId: created.id,
        changes: { operation: 'reserve', status: 'active' },
      });
      return created;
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
