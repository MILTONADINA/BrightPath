import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { Tx } from './employment-appeal.helper';
import { deciderAuthorityCurrent } from './employment-decision-gates.helper';
import { employmentRecordNotFound, intentConflict } from './employment-decision.rules';
import {
  assertEscalatorIsNotReporter,
  custodyColumns,
  reporterProjection,
  SAFEGUARDING_RECORD_EFFECT,
  safeguardingAudit,
} from './employment-safeguarding.rules';
import {
  EmploymentSafeguardingEscalationDto,
  EmploymentSafeguardingMineQueryDto,
  EmploymentSafeguardingReportDto,
} from './dto/employment-safeguarding.dto';

const SERIALIZABLE = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };
const DEFAULT_LIMIT = 25;

/**
 * feature-16 FR-016 and US-16.1: safeguarding reports are recorded separately from
 * HR complaints. Intake writes the report and a value-free audit row only. The human
 * escalation is a separately granted, separately recorded act; neither path contacts
 * an external authority or calls any provider (SAFEGUARDING_RECORD_EFFECT).
 */
@Injectable()
export class EmploymentSafeguardingService {
  constructor(private prisma: PrismaService) {}

  submit(tenantId: string, dto: EmploymentSafeguardingReportDto, actorUserId: string) {
    return this.run(async (tx) => {
      const reporter = await this.reporterStaff(tx, tenantId, actorUserId);
      const scope = { tenant_id: tenantId, organization_id: reporter.organization_id };
      const replay = await tx.employment_safeguarding_reports.findFirst({
        where: { ...scope, reporter_staff_id: reporter.id, intent_id: dto.intent_id },
      });
      if (replay) {
        if (replay.summary_short !== dto.summary_short || replay.urgency !== dto.urgency) {
          intentConflict('safeguarding report');
        }
        return { report: reporterProjection(replay, false), effect: SAFEGUARDING_RECORD_EFFECT };
      }
      const report = await tx.employment_safeguarding_reports.create({
        data: {
          ...scope,
          reporter_staff_id: reporter.id,
          reporter_user_id: actorUserId,
          intent_id: dto.intent_id,
          summary_short: dto.summary_short,
          urgency: dto.urgency,
        },
      });
      await safeguardingAudit(tx, scope, actorUserId, 'employment_safeguarding.reported', reporter.id, {
        urgency: dto.urgency,
      });
      return { report: reporterProjection(report, false), effect: SAFEGUARDING_RECORD_EFFECT };
    });
  }

  /** The reporter's own reports, status only, keyset-paginated (default 25, max 100). */
  async listMine(tenantId: string, query: EmploymentSafeguardingMineQueryDto, actorUserId: string) {
    const reporter = await this.reporterStaff(this.prisma, tenantId, actorUserId);
    const limit = query.limit ?? DEFAULT_LIMIT;
    const where = {
      tenant_id: tenantId,
      organization_id: reporter.organization_id,
      reporter_staff_id: reporter.id,
    };
    const [rows, total] = await Promise.all([
      this.prisma.employment_safeguarding_reports.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
        select: { id: true, created_at: true },
      }),
      this.prisma.employment_safeguarding_reports.count({ where }),
    ]);
    const escalated = await this.prisma.employment_safeguarding_escalations.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: reporter.organization_id,
        report_id: { in: rows.map((row) => row.id) },
      },
      distinct: ['report_id'],
      select: { report_id: true },
      take: rows.length,
    });
    const escalatedIds = new Set(escalated.map((e) => e.report_id));
    const page = toCursorPage(rows, limit, total);
    return {
      data: page.data.map((row) => reporterProjection(row, escalatedIds.has(row.id))),
      meta: page.meta,
    };
  }

  escalate(
    reportId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentSafeguardingEscalationDto,
    actorUserId: string,
  ) {
    const custody = custodyColumns(dto);
    return this.run(async (tx) => {
      const report = await tx.employment_safeguarding_reports.findFirst({
        where: { id: reportId, tenant_id: tenantId, ...requiredOrganizationRecordScopeWhere(scope) },
        select: { id: true, organization_id: true, reporter_user_id: true, reporter_staff_id: true },
      });
      if (!report) employmentRecordNotFound('Safeguarding report');
      const where = { tenant_id: tenantId, organization_id: report.organization_id };
      const replay = await tx.employment_safeguarding_escalations.findFirst({
        where: { ...where, intent_id: dto.intent_id },
      });
      if (replay) {
        if (replay.report_id !== report.id) intentConflict('safeguarding escalation');
        return { escalation: replay, effect: SAFEGUARDING_RECORD_EFFECT };
      }
      assertEscalatorIsNotReporter(actorUserId, report.reporter_user_id);
      const current = await deciderAuthorityCurrent(
        tx,
        tenantId,
        report.organization_id,
        actorUserId,
        'employment.safeguarding.escalate',
      );
      if (!current) {
        throw new DomainException(
          ErrorCode.OPERATION_NOT_PERMITTED,
          'The escalation authority is no longer current for this school',
        );
      }
      const escalation = await tx.employment_safeguarding_escalations.create({
        data: {
          ...where,
          report_id: report.id,
          intent_id: dto.intent_id,
          route_ref: dto.route_ref,
          reason_ref: dto.reason_ref,
          escalated_by: actorUserId,
          ...custody,
        },
      });
      await safeguardingAudit(tx, where, actorUserId, 'employment_safeguarding.escalated', report.reporter_staff_id, {
        custody_recorded: String(custody.evidence_custody_ref !== null),
      });
      return { escalation, effect: SAFEGUARDING_RECORD_EFFECT };
    });
  }

  private async reporterStaff(db: Pick<Tx, 'staff'>, tenantId: string, actorUserId: string) {
    const reporter = await db.staff.findFirst({
      where: { tenant_id: tenantId, user_id: actorUserId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    if (!reporter) employmentRecordNotFound('Staff member');
    return reporter;
  }

  private async run<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DomainException(ErrorCode.EMPLOYMENT_INTENT_CONFLICT, 'This intent was already recorded');
      }
      throw error;
    }
  }
}
