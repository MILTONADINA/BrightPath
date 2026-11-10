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

/**
 * FR-003: re-check every PENDING delivery of a queued notice against the
 * CURRENT relationship, preference and policy right before dispatch. A revoked
 * guardian relationship or preference denies; the notice itself and any
 * academic state are untouched. The future provider dispatcher calls this in
 * the same transaction that claims a delivery.
 */
export async function revalidatePendingDeliveries(
  tx: Pick<Prisma.TransactionClient, 'attendance_notice_deliveries'>,
  actor: TertiaryActor,
  notice: {
    id: string;
    wordingKey: string;
    locale: string;
    carriesSensitivePercentage: boolean;
  },
  policy: TertiaryNoticePolicy | null,
  now: Date,
): Promise<number> {
  const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
  const pending = await tx.attendance_notice_deliveries.findMany({
    where: { ...scope, notice_id: notice.id, state: 'PENDING' },
    select: { id: true, audience: true, channel: true },
    take: 100,
  });
  let denied = 0;
  for (const delivery of pending) {
    const verdict = noticeAdmitted(
      {
        audience: delivery.audience as TertiaryNoticeAudience,
        channel: delivery.channel as TertiaryNoticeChannel,
        wordingKey: notice.wordingKey,
        locale: notice.locale,
        carriesSensitivePercentage: notice.carriesSensitivePercentage,
      },
      tertiaryAudienceAuthority(delivery.audience as TertiaryNoticeAudience),
      policy,
    );
    if (verdict.ok) continue;
    const result = await tx.attendance_notice_deliveries.updateMany({
      where: { ...scope, id: delivery.id, state: 'PENDING' },
      data: { state: 'DENIED', denial_code: verdict.denial, attempted_at: now },
    });
    denied += result.count;
  }
  return denied;
}
