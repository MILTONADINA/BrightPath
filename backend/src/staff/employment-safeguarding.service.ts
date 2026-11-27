import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { Tx } from './employment-appeal.helper';
import {
  custodyColumns,
  reporterProjection,
} from './employment-safeguarding.rules';
import {
  escalateInTransaction,
  reporterStaff,
  submitReportInTransaction,
} from './employment-safeguarding.helper';
import {
  EmploymentSafeguardingEscalationDto,
  EmploymentSafeguardingMineQueryDto,
  EmploymentSafeguardingReportDto,
} from './dto/employment-safeguarding.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};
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

  submit(
    tenantId: string,
    dto: EmploymentSafeguardingReportDto,
    actorUserId: string,
  ) {
    return this.run((tx) =>
      submitReportInTransaction(tx, tenantId, dto, actorUserId),
    );
  }

  /** The reporter's own reports, status only, keyset-paginated (default 25, max 100). */
  async listMine(
    tenantId: string,
    query: EmploymentSafeguardingMineQueryDto,
    actorUserId: string,
  ) {
    const reporter = await reporterStaff(this.prisma, tenantId, actorUserId);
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
    const escalated =
      await this.prisma.employment_safeguarding_escalations.findMany({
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
      data: page.data.map((row) =>
        reporterProjection(row, escalatedIds.has(row.id)),
      ),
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
    return this.run((tx) =>
      escalateInTransaction(
        tx,
        reportId,
        tenantId,
        scope,
        dto,
        actorUserId,
        custody,
      ),
    );
  }

  private async run<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This intent was already recorded',
        );
      }
      throw error;
    }
  }
}
