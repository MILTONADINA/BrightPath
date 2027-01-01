import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { operatorSchool } from './workflow-operator.helper';
import type {
  WorkflowAdmissionsQueryDto,
  WorkflowAdmissionViewDto,
} from './dto/workflow-outcome-admission.dto';
import {
  ADMISSION_SELECT,
  toAdmissionView,
} from './workflow-admission-record.helper';

export interface WorkflowAdmissionPage {
  pagination: 'LIVE_KEYSET';
  data: WorkflowAdmissionViewDto[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const CURSOR = /^(\d{4}-\d{2}-\d{2}T[0-9:.]+Z)_([0-9a-f-]{36})$/i;

export function decodeCursor(cursor: string): { at: Date; id: string } {
  const match = CURSOR.exec(cursor);
  const at = match ? new Date(match[1]) : null;
  if (!match || !at || Number.isNaN(at.getTime())) {
    throw new BadRequestException('Invalid cursor');
  }
  return { at, id: match[2] };
}

/**
 * Newest-first keyset page of the one picked school. The tenant predicate and
 * the school predicate are both explicit (Prisma bypasses RLS).
 */
export async function listWorkflowAdmissions(
  prisma: PrismaService,
  query: WorkflowAdmissionsQueryDto,
): Promise<WorkflowAdmissionPage> {
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const school = await operatorSchool(prisma, query.organization_id);
  const after = query.cursor ? decodeCursor(query.cursor) : null;
  const rows = await prisma.workflow_outcome_admissions.findMany({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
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
    pagination: 'LIVE_KEYSET',
    data: page.map(toAdmissionView),
    meta: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last ? `${last.created_at.toISOString()}_${last.id}` : null,
    },
  };
}
