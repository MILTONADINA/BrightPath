import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { loadLedgerObligation } from '../finance-collection/ledger/ledger-headroom.helper';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import type { FinanceAdjustmentsAidCreditDto } from './dto/finance-adjustments-aid.dto';
import { assertObligationMatches } from './finance-adjustments-scope.helper';

/** Called under the shared tenant writer lock, before any credit or audit write. */
export async function assertAidObligationHeadroom(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
  dto: FinanceAdjustmentsAidCreditDto,
  studentId: string,
): Promise<void> {
  await assertObligationMatches(
    tx,
    p,
    dto.obligation_id,
    studentId,
    dto.currency,
  );
  const obligation = await loadLedgerObligation(tx, {
    tenantId: p.tenantId,
    obligationId: dto.obligation_id,
    scope: { tenantWide: false, organizationIds: [p.organizationId] },
    // Preserve the aid obligation-state contract; a paid invoice has zero
    // headroom and gets the same excess-value refusal as every other hold.
    requireOpen: false,
  });
  if (new Prisma.Decimal(dto.amount).gt(obligation.headroom)) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'Credit exceeds the remaining obligation headroom',
    );
  }
}
