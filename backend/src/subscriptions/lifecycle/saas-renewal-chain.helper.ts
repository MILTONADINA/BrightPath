import type { SubscriptionRow, Tx } from './saas-lifecycle-store.helper';

/**
 * Feature 93 PBR-3: the end a school's next term must continue from.
 *
 * Term numbers are subscription-wide; the chain is the school's. A term that
 * renews another school's billing period is not part of it, and a term that
 * renews no billing period (operator, reactivation) is part of every chain.
 * A school with no term in its chain continues from the current period end,
 * unless another school already has a term: then there is nothing to continue
 * and billing states that school's first start.
 */
export async function schoolChainEnd(
  tx: Pick<Tx, '$queryRaw'>,
  sub: Pick<SubscriptionRow, 'id' | 'tenant_id' | 'current_period_end'>,
  schoolId: string,
): Promise<Date | null> {
  const [chain] = await tx.$queryRaw<
    { ends_at: Date | null; shared: boolean }[]
  >`
    SELECT
      (SELECT t.ends_at FROM public.subscription_terms t
       WHERE t.tenant_id = ${sub.tenant_id}::uuid AND t.subscription_id = ${sub.id}::uuid
         AND NOT EXISTS (
           SELECT 1 FROM public.platform_billing_periods p
           WHERE p.tenant_id = t.tenant_id AND p.id = t.intent_id
             AND p.school_id <> ${schoolId}::uuid)
       ORDER BY t.term_no DESC LIMIT 1) AS ends_at,
      EXISTS (
        SELECT 1 FROM public.subscription_terms t
        JOIN public.platform_billing_periods p
          ON p.tenant_id = t.tenant_id AND p.id = t.intent_id
        WHERE t.tenant_id = ${sub.tenant_id}::uuid AND t.subscription_id = ${sub.id}::uuid
          AND p.school_id <> ${schoolId}::uuid) AS shared`;
  return chain.ends_at ?? (chain.shared ? null : sub.current_period_end);
}
