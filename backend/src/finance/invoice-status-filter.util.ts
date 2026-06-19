import { Prisma } from '@prisma/client';

/**
 * Build the Prisma `status` filter for an invoices read.
 *
 * Accepts either a single status (`'pending'`) or a comma-joined list
 * (`'pending,partial,overdue'`). A list is expanded to an `IN (...)` match so a
 * multi-status caller never compares the literal comma-string against a
 * single-status row (which can never be equal, silently returning []). Mirrors
 * the long-standing behaviour of the payments read path.
 */
export function invoiceStatusFilter(
  status: string,
): Prisma.invoicesWhereInput['status'] {
  return status.includes(',') ? { in: status.split(',') } : status;
}
