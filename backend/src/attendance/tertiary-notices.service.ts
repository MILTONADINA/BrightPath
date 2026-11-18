import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TertiaryIssueNoticeDto,
  TertiaryWithdrawNoticeDto,
} from './dto/tertiary-notices.dto';
import { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  requireTertiaryCapabilityOpaque,
  tertiaryCursorArgs,
  tertiaryNotFound,
  tertiaryPage,
  tertiaryPolicyMissing,
  tertiaryRequestDigest,
  tertiaryStateConflict,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import { loadApprovedRule, parseNoticePolicy } from './tertiary-policy-rules.helper';
import { planDeliveries } from './tertiary-notice-delivery.helper';

const DELIVERY_SELECT = {
  id: true,
  channel: true,
  audience: true,
  state: true,
  denial_code: true,
  attempted_at: true,
} as const;

const toDelivery = (d: {
  id: string; channel: string; audience: string; state: string;
  denial_code: string | null; attempted_at: Date | null;
}) => ({ ...d, attempted_at: d.attempted_at?.toISOString() ?? null });

/**
 * FR-002 / FR-003 / US-86.2: advisory notices from the versioned projection
 * under an approved notice policy. Delivery state is separate from the notice
 * and a denied or missing delivery never becomes an academic decision. The
 * school "notify every linked guardian on an absent mark" behaviour is not
 * inherited; no provider is called here (dispatch is a later adapter).
 */
@Injectable()
export class TertiaryNoticesService {
  constructor(private readonly prisma: PrismaService) {}

  issue(actor: TertiaryActor, dto: TertiaryIssueNoticeDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.notice.issue', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.attendance_notices.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { id: true, request_digest: true },
        }),
        digest,
      );
      if (replay) return this.view(actor, replay.id);
      const policy = parseNoticePolicy(
        await loadApprovedRule(this.prisma, actor, 'NOTICE', dto.policy_rule_id, now),
      );
      if (!policy) throw tertiaryPolicyMissing('notice');
      const projection = await computeTertiaryProjection(this.prisma, actor, dto.learner_id, dto.cohort_id);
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
      const id = await this.prisma.$transaction(async (tx) => {
        if (dto.corrects_id) {
          const corrected = await tx.attendance_notices.updateMany({
            where: { ...scope, id: dto.corrects_id, learner_id: dto.learner_id, state: 'ISSUED' },
            data: { state: 'CORRECTED' },
          });
          if (corrected.count !== 1) throw tertiaryStateConflict('Only an issued notice of this learner can be corrected');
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
        await auditTertiary(tx, actor, 'tertiary.notice.issue', 'attendance_notice', notice.id, {
          corrects_id: dto.corrects_id ?? null,
          denied: planned.filter((p) => p.state === 'DENIED').length,
        });
        return notice.id;
      });
      return this.view(actor, id);
    });
  }

  withdraw(actor: TertiaryActor, id: string, dto: TertiaryWithdrawNoticeDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.notice.issue', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const notice = await this.prisma.attendance_notices.findFirst({
        where: { ...scope, id },
        select: { state: true, withdrawal_reason: true },
      });
      if (!notice) throw tertiaryNotFound();
      if (notice.state === 'WITHDRAWN' && notice.withdrawal_reason === dto.reason) {
        return this.view(actor, id);
      }
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.attendance_notices.updateMany({
          where: { ...scope, id, state: 'ISSUED' },
          data: { state: 'WITHDRAWN', withdrawn_at: now, withdrawn_by: actor.userId, withdrawal_reason: dto.reason },
        });
        if (updated.count !== 1) throw tertiaryStateConflict('Only an issued notice can be withdrawn');
        await tx.attendance_notice_deliveries.updateMany({
          where: { ...scope, notice_id: id, state: 'PENDING' },
          data: { state: 'WITHDRAWN' },
        });
        await auditTertiary(tx, actor, 'tertiary.notice.withdraw', 'attendance_notice', id, { reason: dto.reason });
      });
      return this.view(actor, id);
    });
  }

  deliveries(actor: TertiaryActor, id: string, query: TertiaryAttendanceDecisionPageQueryDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(this.prisma, actor, 'tertiary.attendance.notice.issue', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const notice = await this.prisma.attendance_notices.findFirst({ where: { ...scope, id }, select: { id: true } });
      if (!notice) throw tertiaryNotFound();
      const limit = query.limit ?? 25;
      const rows = await this.prisma.attendance_notice_deliveries.findMany({
        where: { ...scope, notice_id: id },
        select: DELIVERY_SELECT,
        ...tertiaryCursorArgs(limit, query.cursor),
        take: limit + 1,
      });
      const page = tertiaryPage(rows, limit);
      return { data: page.data.map(toDelivery), meta: page.meta };
    });
  }

  private async view(actor: TertiaryActor, id: string) {
    const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
    const notice = await this.prisma.attendance_notices.findFirst({
      where: { ...scope, id },
      select: { id: true, learner_id: true, wording_key: true, locale: true, state: true, corrects_id: true },
    });
    if (!notice) throw tertiaryNotFound();
    const deliveries = await this.prisma.attendance_notice_deliveries.findMany({
      where: { ...scope, notice_id: id },
      select: DELIVERY_SELECT,
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    return { ...notice, deliveries: deliveries.map(toDelivery), is_academic_decision: false as const };
  }
}
