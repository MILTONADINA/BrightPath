import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { pageOf } from '../attendance/attendance-page.helper';
import {
  type AssignmentApproverPort,
  type AssignmentFamily,
  RefusingAssignmentApprover,
  requireNamedAssignmentApprover,
} from './assignment-approver.port';
import type { AssignmentContext } from './assignment-lifecycle.helper';
import type { DutyAssignmentListQueryDto } from './dto/assignment-decision.dto';
import type { AssignmentOptionsQueryDto } from './dto/assignment-options.dto';
import { namedHistory } from './assignment-history-names.helper';
import { assignmentOptions } from './assignment-options.helper';

/** A purpose-limited decision history, never a general staff/welfare profile. */
@Injectable()
export class AssignmentHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: AssignmentApproverPort = new RefusingAssignmentApprover(),
  ) {}

  async list(
    context: AssignmentContext,
    family: AssignmentFamily,
    query: DutyAssignmentListQueryDto,
  ) {
    await this.admit(context, family);
    const args = {
      where: {
        tenant_id: context.tenantId,
        organization_id: context.schoolId,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      orderBy: { id: 'asc' as const },
    };
    // One row past the page, named in each query: it decides `hasMore`.
    const take = query.limit + 1;
    const boardingSelect = {
      id: true,
      granted_at: true,
      effective_to: true,
      prior_id: true,
      dormitory_id: true,
      staff_user_id: true,
      capability: true,
      revoked_at: true,
      endings: {
        where: {
          tenant_id: context.tenantId,
          organization_id: context.schoolId,
        },
        // Who recorded the end and when: a cancelled replacement shows both.
        select: { effective_at: true, actor_id: true, created_at: true },
        // Endings are append-only; the earliest one is the end.
        orderBy: { effective_at: 'asc' as const },
        take: 1,
      },
    } as const;
    const rows =
      family === 'employment.assignments'
        ? await this.prisma.hr_staff_assignments.findMany({
            ...args,
            take,
            select: {
              id: true,
              effective_from: true,
              effective_to: true,
              prior_id: true,
              employment_id: true,
              kind: true,
              target_id: true,
              endings: boardingSelect.endings,
            },
          })
        : family === 'boarding.welfare.assignments'
          ? await this.prisma.boarding_welfare_assignments.findMany({
              ...args,
              take,
              select: boardingSelect,
            })
          : await this.prisma.boarding_placement_assignments.findMany({
              ...args,
              take,
              select: boardingSelect,
            });
    const items = rows.map((row) => ({
      id: row.id,
      effective_from: 'granted_at' in row ? row.granted_at : row.effective_from,
      effective_to: row.effective_to,
      prior_id: row.prior_id,
      ending_at: row.endings[0]?.effective_at ?? null,
      ending_recorded_by: row.endings[0]?.actor_id ?? null,
      ending_recorded_at: row.endings[0]?.created_at ?? null,
      ...('granted_at' in row
        ? {
            dormitory_id: row.dormitory_id,
            staff_user_id: row.staff_user_id,
            capability: row.capability,
            revoked_at: row.revoked_at,
          }
        : {
            employment_id: row.employment_id,
            kind: row.kind,
            target_id: row.target_id,
          }),
    }));
    // INV-VERIFY-202: the probe row decides `hasMore`; the mode is declared.
    const page = pageOf(items, query.limit, (item) => item.id);
    return {
      ...page,
      data: await namedHistory(this.prisma, context, page.data),
    };
  }

  /** The lists a decision picks from; the same door as the history. */
  async options(
    context: AssignmentContext,
    family: AssignmentFamily,
    query: AssignmentOptionsQueryDto,
  ) {
    await this.admit(context, family);
    const area =
      family === 'employment.assignments' ? 'employment' : 'dormitory';
    return assignmentOptions(this.prisma, context, area, query);
  }

  private async admit(context: AssignmentContext, family: AssignmentFamily) {
    if (!scopeCoversOrganization(context.scope, context.schoolId)) {
      throw new NotFoundException('Assignment target not found');
    }
    // A tenant-wide scope covers any id: the school must be this tenant's.
    const school = await this.prisma.organizations.findFirst({
      where: { id: context.schoolId, tenant_id: context.tenantId },
      select: { id: true },
    });
    if (!school) throw new NotFoundException('Assignment target not found');
    await requireNamedAssignmentApprover(
      this.approvers,
      context.schoolId,
      family,
      context.actorId,
    );
  }
}
