import { canonicalJson } from '../attendance/attendance-intent.helper';
import { beforeEffect } from './tertiary-authority.helper';
import { intentConflict, type TertiaryTx } from './tertiary-db.helper';
import type { TertiaryCtx } from './tertiary-scope.helper';

/**
 * One intent belongs to one person, school, act and content, across drafts and
 * acts. Call after the school grant lock, inside the writing transaction.
 */
export async function priorIntent(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  intentId: string,
) {
  const where = { tenant_id: ctx.tenantId, intent_id: intentId };
  const [draft, act] = await Promise.all([
    tx.tertiary_publication_drafts.findFirst({ where }),
    tx.tertiary_publication_acts.findFirst({ where }),
  ]);
  return { draft, act };
}

export function sameContent(left: unknown, right: unknown): boolean {
  const plain = (value: unknown): unknown =>
    JSON.parse(JSON.stringify(value)) as unknown;
  return canonicalJson(plain(left)) === canonicalJson(plain(right));
}

export function refuseIntent(): never {
  throw beforeEffect(intentConflict());
}
