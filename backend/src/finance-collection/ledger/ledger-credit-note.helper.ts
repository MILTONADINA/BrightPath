import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertSameCurrency,
  assertWithinHeadroom,
  semanticDigest,
} from '../finance-collection-intent.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import { loadLedgerObligation } from './ledger-headroom.helper';

/**
 * FR-018: the legacy credit-note redemption lands as one applied
 * ledger_adjustments credit fact (origin credit_note) instead of incrementing
 * invoices.amount_paid. The authority is the issued credit note itself; its
 * provenance (note id + application id) stays attributable. The obligation is
 * checked against the one headroom shared with allocation and waiver, and the
 * invoice and payment rows are never modified.
 *
 * Must run inside the caller's transaction after the invoice lock; the
 * deferred headroom trigger is the concurrent backstop.
 */
export async function appendCreditNoteCredit(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoiceId: string;
    creditNoteId: string;
    applicationId: string;
    amount: Prisma.Decimal;
    currency: string;
    actorId: string | undefined;
    actorScope: ActorOrganizationScope | undefined;
  },
): Promise<{ adjustmentId: string }> {
  if (!args.actorId) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'A credit-note redemption needs an authenticated actor',
    );
  }
  const obligation = await loadLedgerObligation(tx, {
    tenantId: args.tenantId,
    obligationId: args.invoiceId,
    scope: args.actorScope ?? { tenantWide: true, organizationIds: [] },
  });
  assertSameCurrency(obligation.currency, args.currency);
  assertWithinHeadroom(obligation.headroom, args.amount);
  const now = new Date();
  const row = await tx.ledger_adjustments.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: obligation.organizationId,
      kind: 'credit',
      origin: 'credit_note',
      source_id: args.creditNoteId,
      obligation_id: obligation.id,
      student_id: obligation.studentId,
      payer_ref: null,
      amount: args.amount,
      currency: args.currency,
      status: 'applied',
      reason: 'Credit-note redemption',
      headroom_ref: `obligation:${obligation.id}`,
      intent_id: args.applicationId,
      semantic_digest: semanticDigest('finance.credit_note.redeem', {
        credit_note_id: args.creditNoteId,
        application_id: args.applicationId,
        invoice_id: obligation.id,
        amount: args.amount.toFixed(2),
        currency: args.currency,
      }),
      requested_by: args.actorId,
      decided_at: now,
    },
    select: { id: true },
  });
  await writeLedgerAudit(tx, {
    tenantId: args.tenantId,
    actorId: args.actorId,
    resourceType: 'LedgerCredit',
    resourceId: row.id,
    action: 'finance.credit.credit_note_applied',
  });
  return { adjustmentId: row.id };
}
