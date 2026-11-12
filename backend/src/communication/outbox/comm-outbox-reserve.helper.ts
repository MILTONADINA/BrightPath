import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  evaluateSmsBudget,
  SMS_BUDGET_NOT_CONFIGURED,
  segmentsUsedInPeriod,
  type SmsBudgetClient,
  type SmsBudgetPolicy,
} from '../sms/sms-budget.helper';

type ReserveClient = SmsBudgetClient &
  Pick<Prisma.TransactionClient, '$queryRaw'>;

/**
 * features/feature-09 FR-017 + FR-023. Locks the tenant's covering budget row FOR
 * UPDATE inside the caller's transaction, so two concurrent enqueues for one tenant
 * serialize: the second sees the first's reservation and the budget can never be
 * exceeded by concurrent sends. Throws SMS_BUDGET_NOT_CONFIGURED when no budget
 * covers now.
 */
export async function lockActiveSmsBudget(
  tx: ReserveClient,
  tenantId: string,
  now: Date,
): Promise<SmsBudgetPolicy> {
  const rows = await tx.$queryRaw<SmsBudgetPolicy[]>(
    Prisma.sql`SELECT version, max_bytes_per_message, max_segments_per_message,
        period_segment_allowance, period_start, period_end
      FROM public.communication_sms_budget_policies
      WHERE tenant_id = ${tenantId}::uuid
        AND period_start <= ${now}
        AND period_end > ${now}
      ORDER BY version DESC
      LIMIT 1
      FOR UPDATE`,
  );
  const policy = rows[0];
  if (!policy) throw new ForbiddenException(SMS_BUDGET_NOT_CONFIGURED);
  return policy;
}

/**
 * Refuses with the registered code when reserving `recipientCount` messages of this
 * body would exceed any limit of the locked policy. Must run under the lock above.
 */
export async function assertReservationFits(
  tx: SmsBudgetClient,
  tenantId: string,
  policy: SmsBudgetPolicy,
  body: string,
  recipientCount: number,
): Promise<void> {
  const used = await segmentsUsedInPeriod(tx, tenantId, policy);
  const refusal = evaluateSmsBudget(policy, body, recipientCount, used);
  if (refusal) throw new ForbiddenException(refusal);
}
