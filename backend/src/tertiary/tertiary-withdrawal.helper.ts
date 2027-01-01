import { priorIntent, refuseIntent } from './tertiary-act.helper';
import type { TertiaryTx } from './tertiary-db.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

/** True when this exact act was already recorded under the intent. */
export async function withdrawnBefore(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  offeringId: string,
  intentId: string,
) {
  const { draft, act } = await priorIntent(tx, ctx, intentId);
  if (!draft && !act) return false;
  if (
    !act ||
    act.organization_id !== ctx.organizationId ||
    act.actor_id !== ctx.actorId ||
    act.act !== 'withdraw' ||
    act.result_id !== offeringId
  )
    refuseIntent();
  return true;
}

export async function recordWithdrawal(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  offeringId: string,
  intentId: string,
) {
  await tx.tertiary_publication_acts.create({
    data: {
      ...scopeWhere(ctx),
      act: 'withdraw',
      draft_id: null,
      result_id: offeringId,
      actor_id: ctx.actorId,
      intent_id: intentId,
      content: {},
    },
  });
}
