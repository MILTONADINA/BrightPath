import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * A draft is a school's own (`tenant_id` set) or the platform default (no
 * school). The two live in two tables so no tenant column is nullable.
 */
type DraftDb = Pick<
  Prisma.TransactionClient,
  'subscription_policy_drafts' | 'platform_default_subscription_policy_drafts'
>;

type NewDraft =
  Prisma.platform_default_subscription_policy_draftsUncheckedCreateInput;

type Publication = {
  published_at: Date;
  published_by: string;
  published_policy_id: string;
};

/** Platform operators only: the one caller reads across every school. */
export async function findDraft(
  db: DraftDb,
  where: { id: string } | { intent_id: string },
) {
  const own = await db.subscription_policy_drafts.findUnique({ where });
  const platform =
    await db.platform_default_subscription_policy_drafts.findUnique({
      where: own ? { intent_id: own.intent_id } : where,
    });
  if (
    platform &&
    (own ||
      ('id' in where &&
        (await db.subscription_policy_drafts.findUnique({
          where: { intent_id: platform.intent_id },
        }))))
  ) {
    throw new ConflictException({
      code: 'LIFECYCLE.INTENT.CONFLICT',
      message: 'intent_id already used',
    });
  }
  if (own) return own;
  return platform ? { ...platform, tenant_id: null } : null;
}

export async function createDraft(
  db: DraftDb,
  tenantId: string | null,
  data: NewDraft,
) {
  if (tenantId) {
    return db.subscription_policy_drafts.create({
      data: { ...data, tenant_id: tenantId },
    });
  }
  const row = await db.platform_default_subscription_policy_drafts.create({
    data,
  });
  return { ...row, tenant_id: null };
}

export function markPublished(
  db: DraftDb,
  draft: { id: string; tenant_id: string | null },
  data: Publication,
) {
  const where = { id: draft.id, published_at: null };
  return draft.tenant_id
    ? db.subscription_policy_drafts.updateMany({
        where: { ...where, tenant_id: draft.tenant_id },
        data,
      })
    : db.platform_default_subscription_policy_drafts.updateMany({
        where,
        data,
      });
}

/** One id-ordered keyset page over both tables. */
export async function listDrafts(
  db: DraftDb,
  cursor: string | undefined,
  take: number,
) {
  const where = cursor ? { id: { gt: cursor } } : {};
  const orderBy = { id: 'asc' as const };
  const [own, platform] = await Promise.all([
    db.subscription_policy_drafts.findMany({ where, orderBy, take }),
    db.platform_default_subscription_policy_drafts.findMany({
      where,
      orderBy,
      take,
    }),
  ]);
  return [...own, ...platform.map((row) => ({ ...row, tenant_id: null }))]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, take);
}

export function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

/** The terms a draft carries and the published version copies. */
export function policyTerms(row: {
  grace_period_hours?: number | null;
  notice_hours?: number | null;
  appeal_window_hours?: number | null;
  skew_tolerance_seconds: number;
  outage_rule?: string | null;
  allows_immediate_cancel?: boolean;
  minimum_rights: unknown;
  effective_at: Date | string;
  reason: string;
}) {
  return {
    grace_period_hours: row.grace_period_hours ?? null,
    notice_hours: row.notice_hours ?? null,
    appeal_window_hours: row.appeal_window_hours ?? null,
    skew_tolerance_seconds: row.skew_tolerance_seconds,
    outage_rule: row.outage_rule ?? null,
    allows_immediate_cancel: row.allows_immediate_cancel ?? false,
    minimum_rights: row.minimum_rights as string[],
    effective_at: new Date(row.effective_at),
    reason: row.reason,
  };
}

/** Control-plane audit fact, written in the transaction of the effect. */
export async function recordPolicyFact(
  db: Pick<Prisma.TransactionClient, 'control_plane_audit_facts'>,
  actorId: string,
  step: 'drafted' | 'published',
  draftId: string,
): Promise<void> {
  await db.control_plane_audit_facts.create({
    data: {
      action: `subscription_policy.${step}`,
      resource_type: 'subscription_policy_draft',
      resource_id: draftId,
      outcome_code: 'succeeded',
      actor_id: actorId,
      details: {},
    },
  });
}
