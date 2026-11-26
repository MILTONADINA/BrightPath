import { Prisma, type ledger_settlements } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { fromMinorUnits } from './finance-adjustments-money.helper';

/** collection_settlements.amount is numeric(15, 2). */
const COLLECTION_SCALE = 2;
const COLLECTION_MAX = new Prisma.Decimal('9999999999999.99');

/**
 * Exact collection-ledger amount of `minor` units, or a refusal. Called
 * before any write so an unrepresentable amount records nothing.
 */
export function collectionAmount(
  minor: bigint,
  currency: string,
): Prisma.Decimal {
  const amount = new Prisma.Decimal(fromMinorUnits(minor, currency));
  if (amount.decimalPlaces() > COLLECTION_SCALE || amount.gt(COLLECTION_MAX)) {
    throw new DomainException(
      ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      'Amount is not exactly representable in the collection ledger',
    );
  }
  return amount;
}

/**
 * BP-FIN-MANUAL-SETTLEMENT-001 + FR-022 (F19 BP-PAYMENT-ALLOCATE-001,
 * BP-PAYMENT-REVERSAL-001): the collection-ledger fact of one recorded manual
 * settlement, written in the SAME transaction under the SAME id as its
 * `ledger_settlements` row. Allocation, refund, reversal and correction then
 * all draw on the ledger's single settlement headroom for that id.
 *
 * origin/state 'manual' with `recorded_by` satisfies
 * collection_settlements_origin_shape. The receipt reference and the payer
 * stay authoritative on the ledger_settlements row of the same id (its
 * tenant-wide (kind, reference) key and the guardian check made at record
 * time), so neither is duplicated here: invoice obligations carry no payer
 * binding and F19 allocation only matches an unbound payer to an unbound
 * payer, so a payer-bound projection could never be allocated. An amount the
 * collection ledger cannot hold exactly is refused, never rounded.
 */
export async function writeManualCollectionFact(
  tx: Prisma.TransactionClient,
  row: ledger_settlements,
): Promise<void> {
  const amount = collectionAmount(row.amount_minor, row.currency);
  await tx.collection_settlements.create({
    data: {
      id: row.id,
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      student_id: row.student_id,
      payer_ref: null,
      amount,
      currency: row.currency,
      state: 'manual',
      origin: 'manual',
      evidence_ref: row.custody_evidence_ref,
      bank_reference: null,
      intent_id: row.intent_id,
      semantic_digest: row.request_digest,
      recorded_by: row.recorded_by,
    },
  });
}
