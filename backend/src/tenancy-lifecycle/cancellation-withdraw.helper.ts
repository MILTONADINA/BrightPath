import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { lockTenantRow } from './tenant-restriction.helper';
import {
  readCancellation,
  recordCancellationFact,
  type TenantCancellationRow,
} from './tenant-cancellation.helper';

/**
 * FR-018c: withdraw a recorded cancellation before its effective date. A repeat
 * answers the withdrawn row. `version` is left alone so that a billing-stop
 * outcome still in flight is recorded.
 */
export function withdrawCancellation(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  cancellationId: string,
  now: Date,
): Promise<TenantCancellationRow> {
  return prisma.$transaction(async (tx) => {
    await lockTenantRow(tx, tenantId);
    const row = await readCancellation(tx, tenantId, cancellationId);
    if (row.state === 'withdrawn') return row;
    const won = await tx.tenant_cancellations.updateMany({
      where: {
        id: cancellationId,
        tenant_id: tenantId,
        state: 'scheduled',
        effective_at: { gt: now },
      },
      data: { state: 'withdrawn' },
    });
    if (won.count !== 1) {
      throw new DomainException(
        ErrorCode.TENANT_CANCELLATION_CONFLICT,
        'This cancellation has taken effect and can no longer be withdrawn',
      );
    }
    await recordCancellationFact(tx, {
      tenantId,
      cancellationId,
      actorUserId,
      fact: 'withdrawn',
      detail: { billing_stop_state: row.billing_stop_state },
    });
    return readCancellation(tx, tenantId, cancellationId);
  });
}
