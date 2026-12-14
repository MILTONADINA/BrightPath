import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/** Shared expiry + dunning budget; transfers reserve another 100 items. */
export const SCHEDULED_SUBSCRIPTION_ITEMS = 1000;
// Reserve at least one dunning page even under continuous expiry backlog.
export const SCHEDULED_EXPIRY_ITEMS = 500;

/** Bounded in-place expiry: no application-side cross-tenant enumerator. */
export async function expireScheduledSubscriptions(
  prisma: PrismaService,
  now: Date,
): Promise<number> {
  const [result] = await prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
    WITH due AS (
      SELECT tenant_id FROM public.tenant_subscription
      WHERE (status IN ('trial', 'trialing') AND trial_ends_at < ${now})
         OR (status = 'cancelled' AND cancel_at_period_end = true
             AND current_period_end < ${now})
      ORDER BY tenant_id ASC
      LIMIT ${SCHEDULED_EXPIRY_ITEMS}
      FOR UPDATE SKIP LOCKED
    ), expired AS (
      UPDATE public.tenant_subscription AS subscription
      SET status = 'expired', updated_at = ${now}
      FROM due WHERE subscription.tenant_id = due.tenant_id
      RETURNING subscription.tenant_id
    )
    SELECT COUNT(*)::integer AS count FROM expired
  `);
  return result?.count ?? 0;
}
