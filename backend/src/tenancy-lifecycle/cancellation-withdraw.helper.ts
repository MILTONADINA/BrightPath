import { Prisma } from '@prisma/client';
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
 * answers the withdrawn row. A claimed pending attempt may already have
 * crossed the provider boundary; only confirmation resolves that uncertainty.
 */
export function withdrawCancellation(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  cancellationId: string,
): Promise<TenantCancellationRow> {
  return prisma.$transaction(async (tx) => {
    await lockTenantRow(tx, tenantId);
    const row = await readCancellation(tx, tenantId, cancellationId);
    if (row.state === 'withdrawn') return row;
    const billingState =
      row.billing_stop_state === 'pending' && row.billing_stop_attempts > 0
        ? 'indeterminate'
        : row.billing_stop_state;
    const won = await tx.$executeRaw(Prisma.sql`
      UPDATE public.tenant_cancellations
      SET state = 'withdrawn', billing_stop_state = ${billingState}, version = version + 1
      WHERE id = ${cancellationId}::uuid AND tenant_id = ${tenantId}::uuid
        AND state = 'scheduled' AND effective_at > clock_timestamp()
    `);
    if (won !== 1) {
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
      detail: { billing_stop_state: billingState },
    });
    return readCancellation(tx, tenantId, cancellationId);
  });
}
