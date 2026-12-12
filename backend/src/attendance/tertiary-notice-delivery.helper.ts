import type { Prisma } from '@prisma/client';
import {
  noticeAdmitted,
  type NoticeDenial,
  type TertiaryNoticeAudience,
  type TertiaryNoticeChannel,
  type TertiaryNoticePolicy,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import type { TertiaryActor } from './tertiary-attendance-decisions.helper';

/**
 * FR-002 / FR-003 delivery authority for one recipient class.
 *
 * Tertiary enrolment never implies a guardian: the school `student_guardians`
 * relationship is NOT a tertiary guardian relationship, and no independent
 * tertiary guardian relationship source exists yet, so the guardian audience
 * always denies (open question O-86-GUARDIAN). The learner has no principal or
 * communication preference in this release (LB-08), so the learner audience
 * denies too until a preference source exists (open question O-86-PREFERENCE).
 * Both answers come from here only, so a future source changes one function.
 */
export function tertiaryAudienceAuthority(audience: TertiaryNoticeAudience): {
  guardianRelationshipCurrent: boolean;
  preferenceCurrent: boolean;
} {
  void audience;
  return { guardianRelationshipCurrent: false, preferenceCurrent: false };
}

export interface PlannedDelivery {
  audience: TertiaryNoticeAudience;
  channel: TertiaryNoticeChannel;
  state: 'PENDING' | 'DENIED';
  denial_code: NoticeDenial | null;
}

/** Evaluate every requested audience x channel pair; denials are recorded, not thrown. */
export function planDeliveries(
  notice: {
    audiences: TertiaryNoticeAudience[];
    channels: TertiaryNoticeChannel[];
    wordingKey: string;
    locale: string;
    carriesSensitivePercentage: boolean;
  },
  policy: TertiaryNoticePolicy | null,
): PlannedDelivery[] {
  const planned: PlannedDelivery[] = [];
  for (const audience of notice.audiences) {
    for (const channel of notice.channels) {
      const verdict = noticeAdmitted(
        {
          audience,
          channel,
          wordingKey: notice.wordingKey,
          locale: notice.locale,
          carriesSensitivePercentage: notice.carriesSensitivePercentage,
        },
        tertiaryAudienceAuthority(audience),
        policy,
      );
      planned.push({
        audience,
        channel,
        state: verdict.ok ? 'PENDING' : 'DENIED',
        denial_code: verdict.ok ? null : verdict.denial,
      });
    }
  }
  return planned;
}

/** A PENDING delivery that is still admitted under current authority. */
export interface AdmittedDelivery {
  id: string;
  audience: TertiaryNoticeAudience;
  channel: TertiaryNoticeChannel;
  recipient_ref: string | null;
}

type NoticeFacts = {
  id: string;
  wordingKey: string;
  locale: string;
  carriesSensitivePercentage: boolean;
};

/**
 * FR-003: re-check every PENDING delivery of a queued notice against the
 * CURRENT relationship, preference and policy right before dispatch. A revoked
 * guardian relationship or preference denies; the notice itself and any
 * academic state are untouched. TertiaryNoticeDispatchService calls this in
 * the same transaction that claims the deliveries and hands ONLY the returned
 * `admitted` rows to a provider adapter.
 */
export async function revalidatePendingDeliveriesDetailed(
  tx: Pick<Prisma.TransactionClient, 'attendance_notice_deliveries'>,
  actor: Pick<TertiaryActor, 'tenantId' | 'organizationId'>,
  notice: NoticeFacts,
  policy: TertiaryNoticePolicy | null,
  now: Date,
  claimedIds?: readonly string[],
): Promise<{ denied: number; admitted: AdmittedDelivery[] }> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const pending = await tx.attendance_notice_deliveries.findMany({
    where: {
      ...scope,
      notice_id: notice.id,
      state: 'PENDING',
      ...(claimedIds ? { id: { in: [...claimedIds] } } : {}),
    },
    select: { id: true, audience: true, channel: true, recipient_ref: true },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  let denied = 0;
  const admitted: AdmittedDelivery[] = [];
  for (const delivery of pending) {
    const audience = delivery.audience as TertiaryNoticeAudience;
    const channel = delivery.channel as TertiaryNoticeChannel;
    const verdict = noticeAdmitted(
      {
        audience,
        channel,
        wordingKey: notice.wordingKey,
        locale: notice.locale,
        carriesSensitivePercentage: notice.carriesSensitivePercentage,
      },
      tertiaryAudienceAuthority(audience),
      policy,
    );
    if (verdict.ok) {
      admitted.push({
        id: delivery.id,
        audience,
        channel,
        recipient_ref: delivery.recipient_ref,
      });
      continue;
    }
    const result = await tx.attendance_notice_deliveries.updateMany({
      where: { ...scope, id: delivery.id, state: 'PENDING' },
      data: { state: 'DENIED', denial_code: verdict.denial, attempted_at: now },
    });
    denied += result.count;
  }
  return { denied, admitted };
}

/** FR-003 revalidation returning only the number of deliveries it denied. */
export async function revalidatePendingDeliveries(
  tx: Pick<Prisma.TransactionClient, 'attendance_notice_deliveries'>,
  actor: Pick<TertiaryActor, 'tenantId' | 'organizationId'>,
  notice: NoticeFacts,
  policy: TertiaryNoticePolicy | null,
  now: Date,
): Promise<number> {
  return (
    await revalidatePendingDeliveriesDetailed(tx, actor, notice, policy, now)
  ).denied;
}
