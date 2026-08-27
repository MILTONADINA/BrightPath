import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export type TenantBoundInvoiceListRelations = {
  tenant_id: string;
  student_id: string;
  academic_year_id: string;
  term_id: string | null;
  students: { id: string; tenant_id: string };
  academic_years: { id: string; tenant_id: string };
  terms: { id: string; tenant_id: string } | null;
  invoiceItems: Array<{ tenant_id: string }>;
};

export function invoiceListRelationIntegrityFailure(): never {
  throw new DomainException(
    ErrorCode.INTERNAL_ERROR,
    'Invoice list relation ownership could not be established',
  );
}

/** Every emitted relation must identify the invoice's own tenant/FK row. */
export function assertInvoiceListRelationIdentity(
  invoice: TenantBoundInvoiceListRelations,
): void {
  const valid =
    invoice.students.id === invoice.student_id &&
    invoice.students.tenant_id === invoice.tenant_id &&
    invoice.academic_years.id === invoice.academic_year_id &&
    invoice.academic_years.tenant_id === invoice.tenant_id &&
    (invoice.term_id
      ? invoice.terms?.id === invoice.term_id &&
        invoice.terms.tenant_id === invoice.tenant_id
      : invoice.terms === null) &&
    invoice.invoiceItems.every((item) => item.tenant_id === invoice.tenant_id);
  if (!valid) {
    invoiceListRelationIntegrityFailure();
  }
}
