import { Prisma } from '@prisma/client';
import { invoiceStatusFilter } from './invoice-status-filter.util';

export interface InvoiceListFilters {
  studentId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  termId?: string;
}

/**
 * Build a tenant-scoped invoices `where` from the list/export filters. The
 * date range applies to issue_date (the list's orderBy field); status is
 * expanded from a comma-joined list to an `IN (...)` match.
 */
export function buildInvoiceListWhere(
  tenantId: string,
  f: InvoiceListFilters,
): Prisma.invoicesWhereInput {
  const where: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
  };
  if (f.studentId) where.student_id = f.studentId;
  if (f.status) where.status = invoiceStatusFilter(f.status);
  if (f.termId) where.term_id = f.termId;
  if (f.startDate || f.endDate) {
    where.issue_date = {
      ...(f.startDate ? { gte: new Date(f.startDate) } : {}),
      ...(f.endDate ? { lte: new Date(f.endDate) } : {}),
    };
  }
  return where;
}
