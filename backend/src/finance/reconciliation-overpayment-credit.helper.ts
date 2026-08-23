import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ReconciliationCreditService } from './reconciliation-credit.service';

type CreditCreator = Pick<ReconciliationCreditService, 'createCreditNote'>;
type CreditNoteInput = Parameters<CreditCreator['createCreditNote']>[0];

interface OverpaymentCreditArgs {
  tenantId: CreditNoteInput['tenantId'];
  studentId: CreditNoteInput['studentId'] | null;
  creditAmount: CreditNoteInput['amount'];
  currency: CreditNoteInput['currency'];
  paymentId: string;
  invoiceId: string;
}

/** Create and log the spendable credit representing an overpayment surplus. */
export async function createOverpaymentCreditNote(
  credit: CreditCreator,
  logger: Pick<Logger, 'log'>,
  tx: Prisma.TransactionClient,
  args: OverpaymentCreditArgs,
): Promise<string | null> {
  if (!args.studentId || !args.tenantId) return null;

  const creditNote = await credit.createCreditNote(
    {
      tenantId: args.tenantId,
      studentId: args.studentId,
      amount: args.creditAmount,
      currency: args.currency,
      reason: `Overpayment on payment ${args.paymentId} against invoice ${args.invoiceId}`,
    },
    tx,
  );
  logger.log(
    `Credit note ${creditNote.id} created for overpayment: ${args.currency} ${new Prisma.Decimal(args.creditAmount).toFixed(2)} ` +
      `for student ${args.studentId} (payment ${args.paymentId}).`,
  );
  return creditNote.id;
}
