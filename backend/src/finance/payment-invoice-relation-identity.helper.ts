import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export type StudentBoundInvoiceRelation = {
  student_id: string;
  invoice_id: string | null;
  invoices: { student_id: string } | null;
};

/** Shared fail-closed outcome for row and whole-cohort relation validation. */
export function paymentInvoiceRelationIntegrityFailure(): never {
  throw new DomainException(
    ErrorCode.INTERNAL_ERROR,
    'Payment invoice relation ownership could not be established',
  );
}

/** Optional invoice relations must resolve and identify the payment/plan student. */
export function assertPaymentInvoiceRelationIdentity(
  row: StudentBoundInvoiceRelation,
): void {
  const valid = row.invoice_id
    ? row.invoices?.student_id === row.student_id
    : row.invoices === null;
  if (!valid) {
    paymentInvoiceRelationIntegrityFailure();
  }
}

export type TenantBoundPaymentListRelations = StudentBoundInvoiceRelation & {
  tenant_id: string;
  students: { tenant_id: string };
  invoices: { student_id: string; tenant_id: string } | null;
};

/** Interactive/export pages must never emit a relation from another tenant. */
export function assertPaymentListRelationIdentity(
  row: TenantBoundPaymentListRelations,
): void {
  assertPaymentInvoiceRelationIdentity(row);
  if (
    row.students.tenant_id !== row.tenant_id ||
    (row.invoices !== null && row.invoices.tenant_id !== row.tenant_id)
  ) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Payment relation ownership could not be established',
    );
  }
}
