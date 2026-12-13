import type { Prisma } from '@prisma/client';
import type { NoticeDenial } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  loadApprovedRule,
  parseNoticePolicy,
} from './tertiary-policy-rules.helper';
import {
  revalidatePendingDeliveriesDetailed,
  type AdmittedDelivery,
} from './tertiary-notice-delivery.helper';
import type { NoticeDispatchAdapter } from './tertiary-notice-dispatch.adapter';
import type {
  TertiaryDispatchBatchResult,
  TertiaryDispatchScope,
} from './tertiary-notice-dispatch.service';

type Tx = Prisma.TransactionClient;
export type NoticeRow = {
  id: string;
  state: string;
  policy_rule_id: string;
  wording_key: string;
  locale: string;
  carries_sensitive_percentage: boolean;
};

/** Re-check and send one ISSUED notice's claimed deliveries (TertiaryNoticeDispatchService). */
export async function dispatchNotice(
  adapters: NoticeDispatchAdapter[],
  tx: Tx,
  scope: TertiaryDispatchScope,
  notice: NoticeRow,
  now: Date,
  result: TertiaryDispatchBatchResult,
  claimedIds?: readonly string[],
): Promise<void> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const policy = parseNoticePolicy(
    await loadApprovedRule(tx, scope, 'NOTICE', notice.policy_rule_id, now),
  );
  const facts = {
    id: notice.id,
    wordingKey: notice.wording_key,
    locale: notice.locale,
    carriesSensitivePercentage: notice.carries_sensitive_percentage,
  };
  const checked = await revalidatePendingDeliveriesDetailed(
    tx,
    scope,
    facts,
    policy,
    now,
    claimedIds,
  );
  result.denied += checked.denied;
  for (const delivery of checked.admitted) {
    const outcome = await sendNotice(adapters, scope, facts, delivery);
    const r = await tx.attendance_notice_deliveries.updateMany({
      where: { ...where, id: delivery.id, state: 'PENDING' },
      data:
        outcome === 'DELIVERED'
          ? { state: 'DELIVERED', denial_code: null, attempted_at: now }
          : { state: 'DENIED', denial_code: outcome, attempted_at: now },
    });
    if (outcome === 'DELIVERED') result.delivered += r.count;
    else countDenial(result, outcome, r.count);
  }
}

/** Hand one admitted delivery to the adapter of its channel; no adapter, no send. */
export async function sendNotice(
  adapters: NoticeDispatchAdapter[],
  scope: TertiaryDispatchScope,
  notice: { id: string; wordingKey: string; locale: string },
  delivery: AdmittedDelivery,
): Promise<'DELIVERED' | NoticeDenial> {
  const adapter = adapters.find((a) => a.channel === delivery.channel);
  if (!adapter) return 'channel_adapter_missing';
  const sent = await adapter.send({
    deliveryId: delivery.id,
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    noticeId: notice.id,
    audience: delivery.audience,
    channel: delivery.channel,
    recipientRef: delivery.recipient_ref,
    wordingKey: notice.wordingKey,
    locale: notice.locale,
  });
  return sent.accepted ? 'DELIVERED' : 'provider_rejected';
}

export function countDenial(
  result: TertiaryDispatchBatchResult,
  code: NoticeDenial,
  n: number,
): void {
  result.denied += n;
  result.denials[code] = (result.denials[code] ?? 0) + n;
}
