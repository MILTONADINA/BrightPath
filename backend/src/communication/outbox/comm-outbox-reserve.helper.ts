import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  evaluateSmsBudget,
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_RESERVING_STATES,
  segmentsAcceptedInPeriod,
  segmentsUsedInPeriod,
  type SmsBudgetClient,
  type SmsBudgetPolicy,
} from '../sms/sms-budget.helper';
import { OUTBOX_DISPATCHING } from './comm-outbox-rules.helper';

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

/** Segments held by every other unsettled row of the tenant, whenever it was queued. */
async function segmentsHeldByOtherRows(
  prisma: SmsBudgetClient,
  tenantId: string,
  rowId: string,
  states: string[],
): Promise<number> {
  const held = await prisma.comm_outbox.aggregate({
    where: {
      tenant_id: tenantId,
      channel: 'sms',
      state: { in: states },
      id: { not: rowId },
    },
    _sum: { reserved_segments: true },
  });
  return held._sum.reserved_segments ?? 0;
}

/** 'undecided': only a send still in flight stands in the way; recheck later. */
export type RowBudgetVerdict = 'admitted' | 'refused' | 'undecided';

/**
 * FR-023 effect-time budget gate. The covering version must admit the message. Under
 * the reserving version the locked reservation already proved the fit, and a recount
 * would read a concurrent in-flight row twice. A newer version (versions are
 * append-only, so only one can change the allowance or the period) must also fit
 * this row with the period's acceptances and every other unsettled row. A
 * dispatching row may already be in those acceptances, so it can hold this row back
 * but never suppress it: the refusal is taken again from reads that cannot count one
 * send twice, acceptances first and then the rows not yet (or no longer) in flight.
 */
export async function budgetVerdictForRow(
  prisma: SmsBudgetClient,
  tenantId: string,
  policy: SmsBudgetPolicy,
  row: { id: string; budget_version?: number },
  body: string,
): Promise<RowBudgetVerdict> {
  if (policy.version === row.budget_version) {
    return evaluateSmsBudget(policy, body, 0, 0) ? 'refused' : 'admitted';
  }
  const fits = (used: number) => !evaluateSmsBudget(policy, body, 1, used);
  const held = await segmentsHeldByOtherRows(
    prisma,
    tenantId,
    row.id,
    SMS_RESERVING_STATES,
  );
  const accepted = await segmentsAcceptedInPeriod(prisma, tenantId, policy);
  if (fits(held + accepted)) return 'admitted';
  const settled = await segmentsAcceptedInPeriod(prisma, tenantId, policy);
  const notInFlight = await segmentsHeldByOtherRows(
    prisma,
    tenantId,
    row.id,
    SMS_RESERVING_STATES.filter((state) => state !== OUTBOX_DISPATCHING),
  );
  return fits(settled + notInFlight) ? 'undecided' : 'refused';
}
