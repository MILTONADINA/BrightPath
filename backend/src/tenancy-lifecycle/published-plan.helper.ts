import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

/**
 * Feature 36 J135 (PROVISIONAL): an offer names a published plan by its
 * catalogue name, never a made-up code. Published: an active catalogue row and
 * the active definition of the same tier. Null when `planCode` names none.
 */
export async function publishedPlanId(
  db: Pick<Prisma.TransactionClient, 'plan_catalog' | 'plan_definitions'>,
  planCode: string,
): Promise<string | null> {
  const plan = await db.plan_catalog.findUnique({
    where: { name: planCode },
    select: { id: true, is_active: true },
  });
  if (!plan || plan.is_active === false) return null;
  const definition = await db.plan_definitions.findUnique({
    where: { tier: planCode },
    select: { status: true },
  });
  return definition?.status === 'active' ? plan.id : null;
}

export async function requirePublishedPlan(
  db: Parameters<typeof publishedPlanId>[0],
  planCode: string,
): Promise<void> {
  if (await publishedPlanId(db, planCode)) return;
  throw new DomainException(
    ErrorCode.OFFER_UNAVAILABLE,
    'The offer must name a published plan',
    { reason: 'no_published_plan' },
  );
}
