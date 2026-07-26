import { Prisma } from '@prisma/client';
import {
  InvoiceStatus,
  OUTSTANDING_INVOICE_STATUSES,
} from '../finance/invoice-status';

const OWNER_REAL_OBLIGATION_STATUSES: InvoiceStatus[] = [
  ...OUTSTANDING_INVOICE_STATUSES,
  'paid',
];

export function buildOwnerInvoiceWhere(
  tenantId: string,
): Prisma.invoicesWhereInput {
  // Draft and cancelled rows once made the same tenant read 25% collected on
  // the owner dashboard but 50% in owner analytics. Keeping the denominator
  // scope here makes every owner-facing "collection rate" use real obligations.
  return {
    tenant_id: tenantId,
    deleted_at: null,
    status: { in: [...OWNER_REAL_OBLIGATION_STATUSES] },
  };
}
