import { Injectable } from '@nestjs/common';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  RecruitmentPickerQueryDto,
  RecruitmentStaffOptionsQueryDto,
} from './recruitment-picker.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  assertSchoolInScope,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import { projectDecision } from './recruitment-decision-model.helper';

const MAX_PAGE = 100;

function page<T>(rows: T[], limit: number, keyOf: (row: T) => string) {
  const shown = rows.slice(0, limit);
  return {
    shown,
    meta: {
      pagination: 'LIVE_KEYSET' as const,
      has_more: rows.length > limit,
      next_after: rows.length > limit ? keyOf(shown[shown.length - 1]) : null,
    },
  };
}

/** The lists the recruitment screens choose from, so no identifier is typed. */
@Injectable()
export class RecruitmentPickerService {
  constructor(private readonly prisma: PrismaService) {}

  /** FR-020: current staff of one school the actor's grant covers. */
  async staffOptions(
    actor: RequisitionActor,
    query: RecruitmentStaffOptionsQueryDto,
  ) {
    assertSchoolInScope(actor, query.organization_id);
    const limit = Math.min(query.limit ?? MAX_PAGE, MAX_PAGE);
    const rows = await this.prisma.staff.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
        deleted_at: null,
        employment_status: { not: 'terminated' },
      },
      select: {
        id: true,
        user_id: true,
        designation: true,
        department: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    const { shown, meta } = page(rows, limit, (row) => row.id);
    const profiles = await this.prisma.profiles.findMany({
      where: {
        tenant_id: actor.tenantId,
        id: { in: shown.map((row) => row.user_id) },
      },
      select: { id: true, full_name: true },
      take: MAX_PAGE,
    });
    const names = new Map(profiles.map((p) => [p.id, p.full_name]));
    return {
      data: shown.map((row) => ({
        user_id: row.user_id,
        name: names.get(row.user_id) ?? row.designation,
        designation: row.designation,
        department: row.department,
      })),
      ...meta,
    };
  }

  /** FR-022: the decisions of one application the actor's grant covers. */
  async decisions(
    actor: RequisitionActor,
    applicationId: string,
    query: RecruitmentPickerQueryDto,
  ) {
    const application = await this.prisma.recruitment_applications.findFirst({
      where: { id: applicationId, tenant_id: actor.tenantId },
      select: { organization_id: true },
    });
    if (
      !application ||
      !scopeCoversOrganization(actor.scope, application.organization_id)
    ) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Application not found',
      );
    }
    const limit = Math.min(query.limit ?? MAX_PAGE, MAX_PAGE);
    const rows = await this.prisma.recruitment_decisions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: applicationId,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    const { shown, meta } = page(rows, limit, (row) => row.id);
    return { data: shown.map(projectDecision), ...meta };
  }
}
