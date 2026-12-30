import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsDecideCorrectionDto } from './dto/finance-adjustments-correction.dto';
import { assertSameCurrency } from './finance-adjustments-money.helper';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import {
  lockSettlement,
  settlementHeadroom,
} from './finance-corrections-headroom.helper';
import { assertWithinApprovalPolicy } from './finance-approval-policy-gate.helper';

type Db = Prisma.TransactionClient;

export function stale(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_STALE_BASE,
    'Source changed since this correction was prepared',
  );
}

/**
 * The decision write of FinanceCorrectionsService.decide, moved verbatim. It
 * runs inside the caller's `$transaction` on the `tx` client it is given.
 */
export async function decideCorrectionInTx(
  tx: Db,
  p: FinanceAdjustmentsPrincipal,
  id: string,
  dto: FinanceAdjustmentsDecideCorrectionDto,
  digest: string,
) {
  const c = await tx.ledger_corrections.findFirst({
    where: { id, ...leafWhere(p) },
    include: { decision: true },
  });
  if (!c) throw notInScope();
  if (c.decision) {
    throw new DomainException(
      ErrorCode.FINANCE_STATE_INVALID,
      'Correction already decided',
    );
  }
  if (c.prepared_by === p.actorId) {
    throw new DomainException(
      ErrorCode.FINANCE_SAME_ACTOR,
      'The preparer cannot decide this correction',
    );
  }
  if (dto.decision === 'approved') {
    const source = await lockSettlement(tx, p, c.source_id);
    assertSameCurrency(source.currency, c.currency);
    const head = await settlementHeadroom(tx, p, source);
    if (head.version !== c.base_version) throw stale();
    if (c.amount_minor > head.remaining) {
      throw new DomainException(
        ErrorCode.FINANCE_HEADROOM_EXCEEDED,
        'Correction exceeds remaining value',
      );
    }
    await assertWithinApprovalPolicy(tx, p, c);
  }
  const decision = await tx.ledger_correction_decisions.create({
    data: {
      ...leafWhere(p),
      correction_id: c.id,
      decision: dto.decision,
      decided_by: p.actorId,
      note: dto.note ?? null,
      intent_id: dto.intent_id,
      request_digest: digest,
    },
  });
  const action =
    dto.decision === 'approved'
      ? 'finance.correction.approved'
      : 'finance.correction.refused';
  await writeFinanceAdjustmentsAudit(
    tx,
    p,
    action,
    'ledger_correction',
    c.id,
    dto.intent_id,
  );
  return decision;
}
