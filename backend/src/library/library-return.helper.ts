import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { libraryBorrowingOrganizationWhere } from './library-organization-scope.helper';
import { Prisma } from '@prisma/client';

const DAILY_OVERDUE_FINE = new Prisma.Decimal('50.00');

/** Return, stock restoration and overdue fine creation are one scoped CAS. */
export async function returnLibraryBook(
  prisma: PrismaService,
  borrowingId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const returnedDate = await resolveTenantLocalDate(prisma, tenantId);
  const { updatedBorrowing, fineAmount } = await prisma.$transaction(
    async (tx) => {
      const borrowing = await tx.library_borrowings.findFirst({
        where: {
          id: borrowingId,
          tenant_id: tenantId,
          ...libraryBorrowingOrganizationWhere(scope),
        },
        include: { library_books: true },
      });
      if (!borrowing) throw new NotFoundException('Borrowing record not found');
      if (borrowing.returned_date) {
        throw new BadRequestException('Book already returned');
      }

      const dueCal = borrowing.due_date?.toISOString().slice(0, 10) ?? null;
      const isOverdue = dueCal !== null && returnedDate > dueCal;
      let daysOverdue = 0;
      if (isOverdue && dueCal) {
        daysOverdue = Math.round(
          (Date.parse(returnedDate + 'T00:00:00Z') -
            Date.parse(dueCal + 'T00:00:00Z')) /
            86_400_000,
        ); // justified: dimensionless whole calendar-day count, never money.
      }
      const fine = new Prisma.Decimal(daysOverdue).mul(DAILY_OVERDUE_FINE);
      const hasFine = fine.greaterThan(0);
      const fineAmount = fine.toFixed(2);

      const transitioned = await tx.library_borrowings.updateMany({
        where: {
          id: borrowingId,
          tenant_id: tenantId,
          book_id: borrowing.book_id,
          returned_date: null,
        },
        data: {
          returned_date: returnedDate,
          fine_amount: hasFine ? fine : null,
        },
      });
      if (transitioned.count === 0) {
        throw new BadRequestException('Book already returned');
      }

      await tx.$executeRaw`
        UPDATE library_books
        SET available_copies = LEAST(available_copies + 1, total_copies),
            updated_at = now()
        WHERE id = ${borrowing.book_id}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND organization_id = ${borrowing.library_books.organization_id}::uuid`;

      if (hasFine && borrowing.borrower_type === 'student') {
        await tx.library_fines.create({
          data: {
            borrowing_id: borrowingId,
            student_id: borrowing.borrower_id,
            fine_type: 'overdue',
            amount: fine,
            days_overdue: daysOverdue,
            status: 'pending',
            tenant_id: tenantId,
          },
        });
      }
      return {
        updatedBorrowing: {
          ...borrowing,
          returned_date: returnedDate,
          fine_amount: hasFine ? fineAmount : null,
        },
        fineAmount,
      };
    },
  );
  // The operation has one canonical response field for its assessed fine.
  // Omitting the snake-case storage column avoids two JSON properties that
  // collapse to the same identifier in generated clients.
  const { fine_amount: storedFineAmount, ...returnedBorrowing } =
    updatedBorrowing;
  void storedFineAmount;
  return { ...returnedBorrowing, fineAmount };
}
