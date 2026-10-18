import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import { canonicalReconciliationCurrency } from './reconciliation-currency';

export function assertReconciliationPaymentRelationIntegrity(
  tx: Prisma.TransactionClient,
  tenantId: string,
  paymentId: string,
  actorScope?: ActorOrganizationScope,
) {
  return assertFinanceCohortRelationIntegrity(tx, {
    tenantId,
    context: 'Reconciliation payment',
    actorScope,
    paymentFilter: Prisma.sql`
      AND integrity_base_payment.id = ${paymentId}::uuid
      AND integrity_base_payment.status = 'completed'
      AND integrity_base_payment.invoice_id IS NULL
    `,
  });
}

export function assertReconciliationInvoiceCandidateIntegrity(
  tx: Prisma.TransactionClient,
  payment: {
    tenant_id: string;
    student_id: string;
    currency?: string | null;
  },
  actorScope?: ActorOrganizationScope,
) {
  return assertFinanceCohortRelationIntegrity(tx, {
    tenantId: payment.tenant_id,
    context: 'Reconciliation invoice candidates',
    actorScope,
    invoiceFilter: Prisma.sql`
      AND integrity_base_invoice.student_id = ${payment.student_id}::uuid
      AND integrity_base_invoice.status IN (${Prisma.join(
        OUTSTANDING_INVOICE_STATUSES,
      )})
      ${sameCurrencySql(
        'integrity_base_invoice',
        canonicalReconciliationCurrency(payment.currency),
      )}
    `,
  });
}
