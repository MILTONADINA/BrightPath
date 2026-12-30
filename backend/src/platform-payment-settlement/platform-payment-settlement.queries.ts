import { Prisma } from '@prisma/client';
import type {
  PlatformPaymentScope,
  PlatformSettlementState,
} from '../platform-payments/platform-payment-contract';

type Tx = Prisma.TransactionClient;

/** What the platform's own journal and quote say is waiting to be applied. */
export interface PaidAttempt {
  provider: string;
  reference: string;
  amount_minor: string;
  currency: string;
}

/**
 * The paid, still unapplied attempt of exactly this tenant, school and payment,
 * with its reservation row locked under the finance writers' tenant lock. A
 * contradicted attempt is never returned; a released one has a failed row,
 * and the database refuses a release once money was reported.
 */
export async function lockPaidAttempt(
  tx: Tx,
  scope: PlatformPaymentScope,
): Promise<PaidAttempt | undefined> {
  const rows = await tx.$queryRaw<PaidAttempt[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${scope.tenantId}::text, 0)
      ) AS locked
    )
    SELECT bound.provider, q.amount_minor::text AS amount_minor, q.currency,
      bound.entry->'binding'->>'providerRef' AS reference
    FROM public.subscription_payments AS p
    CROSS JOIN writer_lock
    JOIN public.platform_payment_quotes AS q
      ON q.payment_id = p.id AND q.tenant_id = p.tenant_id
      AND q.invoice_id = p.invoice_id
    JOIN public.platform_payment_journal AS bound
      ON bound.tenant_id = q.tenant_id AND bound.school_id = q.school_id
      AND bound.payment_id = q.payment_id AND bound.entry->>'kind' = 'bound'
    WHERE p.tenant_id = ${scope.tenantId}::uuid
      AND p.id = ${scope.paymentId}::uuid
      AND q.school_id = ${scope.schoolId}::uuid
      AND p.status = 'pending'
      AND p.payment_reference = 'platform-dispatched:' || p.id::text
      AND EXISTS (SELECT 1 FROM public.platform_payment_journal AS paid
        WHERE paid.tenant_id = q.tenant_id AND paid.school_id = q.school_id
          AND paid.payment_id = q.payment_id
          AND paid.entry->'observation'->>'status' = 'paid')
      AND NOT EXISTS (SELECT 1 FROM public.platform_payment_journal AS held
        WHERE held.tenant_id = q.tenant_id AND held.school_id = q.school_id
          AND held.payment_id = q.payment_id
          AND held.entry->>'kind' = 'contradicted')
    FOR UPDATE OF p
  `);
  return rows[0];
}

/** Give the locked row the provider's reference, only from the dispatch marker. */
export async function takeProviderReference(
  tx: Tx,
  scope: PlatformPaymentScope,
  reference: string,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.subscription_payments AS p
    SET payment_reference = ${reference}, updated_at = now()
    WHERE p.tenant_id = ${scope.tenantId}::uuid
      AND p.id = ${scope.paymentId}::uuid
      AND p.status = 'pending'
      AND p.payment_reference = 'platform-dispatched:' || p.id::text
    RETURNING p.id
  `);
  if (rows.length !== 1)
    throw new Error('platform reservation was not claimed');
}

/** What this payment's row says once it carries its own bound reference. */
export async function appliedState(
  tx: Tx,
  scope: PlatformPaymentScope,
): Promise<PlatformSettlementState> {
  const rows = await tx.$queryRaw<Array<{ status: string }>>(Prisma.sql`
    SELECT p.status
    FROM public.subscription_payments AS p
    JOIN public.platform_payment_quotes AS q
      ON q.payment_id = p.id AND q.tenant_id = p.tenant_id
    JOIN public.platform_payment_journal AS bound
      ON bound.tenant_id = q.tenant_id AND bound.school_id = q.school_id
      AND bound.payment_id = q.payment_id AND bound.entry->>'kind' = 'bound'
      AND bound.entry->'binding'->>'providerRef' = p.payment_reference
    WHERE p.tenant_id = ${scope.tenantId}::uuid
      AND p.id = ${scope.paymentId}::uuid
      AND q.school_id = ${scope.schoolId}::uuid
  `);
  if (rows[0]?.status === 'completed') return 'settled';
  return rows[0]?.status === 'refund_required'
    ? 'refund_required'
    : 'unsettled';
}
