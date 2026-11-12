import { BadRequestException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  WorkflowAdmissionsQueryDto,
  WorkflowAdmissionViewDto,
} from './dto/workflow-outcome-admission.dto';
import {
  ADMISSION_SELECT,
  toAdmissionView,
  workflowAdmissionSchool,
} from './workflow-admission-record.helper';

export interface WorkflowAdmissionPage {
  data: WorkflowAdmissionViewDto[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const CURSOR = /^(\d{4}-\d{2}-\d{2}T[0-9:.]+Z)_([0-9a-f-]{36})$/i;

function decodeCursor(cursor: string): { at: Date; id: string } {
  const match = CURSOR.exec(cursor);
  const at = match ? new Date(match[1]) : null;
  if (!match || !at || Number.isNaN(at.getTime())) {
    throw new BadRequestException('Invalid cursor');
  }
  return { at, id: match[2] };
}

/**
 * Newest-first keyset page of the caller's schools. The tenant predicate and the
 * school predicate are both explicit (Prisma bypasses RLS); a caller with no
 * school scope matches nothing and is never widened to the tenant.
 */
export async function listWorkflowAdmissions(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: WorkflowAdmissionsQueryDto,
): Promise<WorkflowAdmissionPage> {
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const school =
    query.organization_id === undefined
      ? requiredOrganizationRecordScopeWhere(scope)
      : {
          organization_id: await workflowAdmissionSchool(
            prisma,
            tenantId,
            scope,
            query.organization_id,
          ),
        };
  const after = query.cursor ? decodeCursor(query.cursor) : null;
  const rows = await prisma.workflow_outcome_admissions.findMany({
    where: {
      tenant_id: tenantId,
      ...school,
      ...(query.verdict ? { verdict: query.verdict } : {}),
      ...(after
        ? {
            OR: [
              { created_at: { lt: after.at } },
              { created_at: after.at, id: { lt: after.id } },
            ],
          }
        : {}),
    },
    select: ADMISSION_SELECT,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return {
    data: page.map(toAdmissionView),
    meta: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last ? `${last.created_at.toISOString()}_${last.id}` : null,
    },
  };
}
