import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryIssueNoticeDto } from './dto/tertiary-notices.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  tertiaryNotFound,
  tertiaryPolicyMissing,
  tertiaryRequestDigest,
  tertiaryStateConflict,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import {
  loadApprovedRule,
  parseNoticePolicy,
} from './tertiary-policy-rules.helper';
import { planDeliveries } from './tertiary-notice-delivery.helper';

export const DELIVERY_SELECT = {
  id: true,
  channel: true,
  audience: true,
  state: true,
  denial_code: true,
  attempted_at: true,
} as const;

export const toDelivery = (d: {
  id: string;
  channel: string;
  audience: string;
  state: string;
  denial_code: string | null;
  attempted_at: Date | null;
}) => ({ ...d, attempted_at: d.attempted_at?.toISOString() ?? null });

/** FR-002 / US-86.2 issue an advisory notice (TertiaryNoticesService.issue). */
export function issueNotice(
  prisma: PrismaService,
  actor: TertiaryActor,
  dto: TertiaryIssueNoticeDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    await requireTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.notice.issue',
      now,
    );
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const digest = tertiaryRequestDigest(dto);
    const replay = replayOrConflict(
      await prisma.attendance_notices.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (replay) return viewNotice(prisma, actor, replay.id);
    const policy = parseNoticePolicy(
      await loadApprovedRule(prisma, actor, 'NOTICE', dto.policy_rule_id, now),
    );
    if (!policy) throw tertiaryPolicyMissing('notice');
    const projection = await computeTertiaryProjection(
      prisma,
      actor,
      dto.learner_id,
      dto.cohort_id,
    );
    if (projection.projectionVersion !== dto.projection_version) {
      throw new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
        'The attendance projection changed; issue the notice from the current version',
      );
    }
    const planned = planDeliveries(
      {
        audiences: dto.audiences,
        channels: dto.channels,
        wordingKey: dto.wording_key,
        locale: dto.locale,
        carriesSensitivePercentage: dto.carries_sensitive_percentage,
      },
      policy,
    );
    const id = await prisma.$transaction(async (tx) => {
      await recheckTertiaryCapability(
        tx,
        actor,
        'tertiary.attendance.notice.issue',
      );
      if (dto.corrects_id) {
        const corrected = await tx.attendance_notices.updateMany({
          where: {
            ...scope,
            id: dto.corrects_id,
            learner_id: dto.learner_id,
            state: 'ISSUED',
          },
          data: { state: 'CORRECTED' },
        });
        if (corrected.count !== 1)
          throw tertiaryStateConflict(
            'Only an issued notice of this learner can be corrected',
          );
        await tx.attendance_notice_deliveries.updateMany({
          where: { ...scope, notice_id: dto.corrects_id, state: 'PENDING' },
          data: { state: 'WITHDRAWN' },
        });
      }
      const notice = await tx.attendance_notices.create({
        data: {
          ...scope,
          learner_id: dto.learner_id,
          cohort_id: dto.cohort_id,
          projection_version: dto.projection_version,
          policy_rule_id: dto.policy_rule_id,
          wording_key: dto.wording_key,
          locale: dto.locale,
          carries_sensitive_percentage: dto.carries_sensitive_percentage,
          state: 'ISSUED',
          corrects_id: dto.corrects_id ?? null,
          issued_by: actor.userId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select: { id: true },
      });
      await tx.attendance_notice_deliveries.createMany({
        data: planned.map((p) => ({
          ...scope,
          notice_id: notice.id,
          channel: p.channel,
          audience: p.audience,
          state: p.state,
          denial_code: p.denial_code,
          attempted_at: p.state === 'DENIED' ? now : null,
        })),
      });
      await auditTertiary(
        tx,
        actor,
        'tertiary.notice.issue',
        'attendance_notice',
        notice.id,
        {
          corrects_id: dto.corrects_id ?? null,
          denied: planned.filter((p) => p.state === 'DENIED').length,
        },
      );
      return notice.id;
    });
    return viewNotice(prisma, actor, id);
  });
}

/** Read view of one notice and its deliveries (TertiaryNoticesService). */
export async function viewNotice(
  prisma: PrismaService,
  actor: TertiaryActor,
  id: string,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const notice = await prisma.attendance_notices.findFirst({
    where: { ...scope, id },
    select: {
      id: true,
      learner_id: true,
      wording_key: true,
      locale: true,
      state: true,
      corrects_id: true,
    },
  });
  if (!notice) throw tertiaryNotFound();
  const deliveries = await prisma.attendance_notice_deliveries.findMany({
    where: { ...scope, notice_id: id },
    select: DELIVERY_SELECT,
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  return {
    ...notice,
    deliveries: deliveries.map(toDelivery),
    is_academic_decision: false as const,
  };
}
