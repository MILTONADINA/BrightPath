/**
 * The accommodation invoices of one allocation (feature 06 FR-016, O81). They
 * live in the one fee ledger; the allocation is named by the invoice number,
 * and the unique (tenant, invoice number) key keeps each number single.
 */
import { Prisma } from '@prisma/client';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';

export const ACCOMMODATION_FEE_CATEGORY = 'accommodation';
/** Voided and reissued charges of one allocation; far above any real case. */
export const ACCOMMODATION_INVOICE_LIMIT = 20;

const NUMBER_PREFIX = 'ACC-';

export const accommodationInvoiceNumber = (
  allocationId: string,
  sequence: number,
) => `${NUMBER_PREFIX}${allocationId}-${sequence}`;

/**
 * Only the learner's invoices in the hostel's school: the number alone is not
 * proof that a row is this allocation's (feature 06 FR-016).
 */
export async function accommodationInvoices(
  tx: Pick<Prisma.TransactionClient, 'invoices'>,
  tenantId: string,
  owner: { allocationId: string; schoolId: string; studentId: string },
) {
  const numbers = Array.from(
    { length: ACCOMMODATION_INVOICE_LIMIT },
    (_, index) => accommodationInvoiceNumber(owner.allocationId, index + 1),
  );
  const all = await tx.invoices.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: owner.schoolId,
      student_id: owner.studentId,
      invoice_number: { in: numbers },
    },
    take: ACCOMMODATION_INVOICE_LIMIT,
  });
  const live = all.find(
    (row) =>
      !row.deleted_at && !TERMINAL_CREDIT_STATUSES.includes(row.status ?? ''),
  );
  return { live, issued: all.length };
}

/**
 * Whether the learner already owes this published version outside the hostel
 * charge, for example as a batch obligation of any term. Charging it again
 * could bill the same fee twice, so the charge is refused (FR-016).
 */
export async function hasLiveFeeObligation(
  tx: Pick<Prisma.TransactionClient, 'invoices'>,
  tenantId: string,
  owed: { schoolId: string; studentId: string; versionId: string },
): Promise<boolean> {
  const found = await tx.invoices.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: owed.schoolId,
      student_id: owed.studentId,
      fee_policy_version_id: owed.versionId,
      deleted_at: null,
      AND: TERMINAL_CREDIT_STATUSES.map((status) => ({
        status: { not: status },
      })),
      NOT: { invoice_number: { startsWith: NUMBER_PREFIX } },
    },
    select: { id: true },
  });
  return found !== null;
}
