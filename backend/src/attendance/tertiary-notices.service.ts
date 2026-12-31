import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryIssueNoticeDto,
  TertiaryWithdrawNoticeDto,
} from './dto/tertiary-notices.dto';
import { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import {
  auditTertiary,
  requireTertiaryCapability,
  requireTertiaryCapabilityOpaque,
  tertiaryCursorArgs,
  tertiaryNotFound,
  tertiaryPage,
  tertiaryStateConflict,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import {
  DELIVERY_SELECT,
  issueNotice,
  toDelivery,
  viewNotice,
} from './tertiary-notices-issue.helper';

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
    return issueNotice(this.prisma, actor, dto, now);
  }

  withdraw(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryWithdrawNoticeDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma,
        actor,
        'tertiary.attendance.notice.issue',
        now,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const notice = await this.prisma.attendance_notices.findFirst({
        where: { ...scope, id },
        select: { state: true, withdrawal_reason: true },
      });
      if (!notice) throw tertiaryNotFound();
      if (
        notice.state === 'WITHDRAWN' &&
        notice.withdrawal_reason === dto.reason
      ) {
        return this.view(actor, id);
      }
      await this.prisma.$transaction(async (tx) => {
        await recheckTertiaryCapability(
          tx,
          actor,
          'tertiary.attendance.notice.issue',
        );
        const updated = await tx.attendance_notices.updateMany({
          where: { ...scope, id, state: 'ISSUED' },
          data: {
            state: 'WITHDRAWN',
            withdrawn_at: now,
            withdrawn_by: actor.userId,
            withdrawal_reason: dto.reason,
          },
        });
        if (updated.count !== 1)
          throw tertiaryStateConflict('Only an issued notice can be withdrawn');
        await tx.attendance_notice_deliveries.updateMany({
          where: { ...scope, notice_id: id, state: 'PENDING' },
          data: { state: 'WITHDRAWN' },
        });
        await auditTertiary(
          tx,
          actor,
          'tertiary.notice.withdraw',
          'attendance_notice',
          id,
          { reason: dto.reason },
        );
      });
      return this.view(actor, id);
    });
  }

  deliveries(
    actor: TertiaryActor,
    id: string,
    query: TertiaryAttendanceDecisionPageQueryDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.attendance.notice.issue',
        now,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const notice = await this.prisma.attendance_notices.findFirst({
        where: { ...scope, id },
        select: { id: true },
      });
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

  private view(actor: TertiaryActor, id: string) {
    return viewNotice(this.prisma, actor, id);
  }
}
