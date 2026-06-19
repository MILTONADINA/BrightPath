import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
