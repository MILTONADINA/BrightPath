import { Prisma } from '@prisma/client';
import { invoiceStatusFilter } from './invoice-status-filter.util';
import { invoiceCalendarDateRange } from './invoice-date-range.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';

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
  actorScope?: ActorOrganizationScope,
): Prisma.invoicesWhereInput {
  const where: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...invoiceOrganizationWhere(actorScope, tenantId),
  };
  if (f.studentId) where.student_id = f.studentId;
  if (f.status) where.status = invoiceStatusFilter(f.status);
  if (f.termId) where.term_id = f.termId;
  const issueDate = invoiceCalendarDateRange(f.startDate, f.endDate);
  if (issueDate) where.issue_date = issueDate;
  return where;
}
