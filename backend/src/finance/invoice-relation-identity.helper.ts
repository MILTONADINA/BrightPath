import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type InvoicePaymentRelation = {
  id: string;
  student_id: string;
  payments: Array<{ student_id: string }>;
};

/** An invoice may expose only payments made for that same student. */
export function assertInvoicePaymentRelationIdentity(
  invoice: InvoicePaymentRelation,
): void {
  if (
    invoice.payments.some(
      (payment) => payment.student_id !== invoice.student_id,
    )
  ) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Invoice payment relation ownership could not be established',
    );
  }
}
