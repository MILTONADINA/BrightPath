import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';

export type SettlementCustodyIdentity = 'staff_id' | 'actor_user_id';
const logger = new Logger('FinanceSettlementCustodyHolder');

/**
 * SEC-119. The wire field is a staff primary key. Legacy aliases instead name
 * the authenticated actor: resolve that user to a staff primary key here, in
 * the SAME effect transaction, never by accepting either identity as a fallback.
 * PAYER-TEXT-5: a request naming no holder means the signed-in actor's own
 * record; a named holder that does not resolve is never replaced by the actor.
 * Current employment includes probation and leave, not suspension/termination.
 * Missing, foreign, offboarded and ambiguous holders share the module's 404.
 */
export async function resolveSettlementCustodyHolder(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
  staffId: string | undefined,
  identity: SettlementCustodyIdentity,
): Promise<string> {
  const holders = await tx.staff.findMany({
    where: {
      ...(identity === 'actor_user_id' || staffId === undefined
        ? { user_id: p.actorId }
        : { id: staffId }),
      ...leafWhere(p),
      deleted_at: null,
      employment_status: { in: ['active', 'probation', 'on_leave'] },
    },
    select: { id: true },
    take: 2,
  });
  if (holders.length !== 1) {
    logger.warn(
      JSON.stringify({
        event: 'finance.custody_holder.denied',
        operationId: p.operationId,
        code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
      }),
    );
    throw notInScope();
  }
  return holders[0].id;
}
