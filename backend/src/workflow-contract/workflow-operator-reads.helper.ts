/**
 * The operator's paged reads: the schools to pick from, the published
 * transitions to evaluate and one picked school's transition records.
 */
import { BadRequestException } from '@nestjs/common';
import { WORKFLOW_TRANSITION_IDS } from '../common/workflow-contract/workflow-contract.registry';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  WorkflowPageQueryDto,
  WorkflowSchoolPageDto,
  WorkflowSubjectPageDto,
  WorkflowTransitionRecordPageDto,
  WorkflowTransitionRecordsQueryDto,
} from './dto/workflow-operator-reads.dto';
import { decodeCursor } from './workflow-admission-read.helper';
import { operatorSchool } from './workflow-operator.helper';

const limitOf = (query: WorkflowPageQueryDto) =>
  Math.min(query.limit ?? 20, 100);

function pageOf<T>(rows: T[], limit: number, cursorOf: (row: T) => string) {
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const hasMore = rows.length > limit;
  return {
    page,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore && last ? cursorOf(last) : null,
    },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listOperatorSchools(
  prisma: PrismaService,
  query: WorkflowPageQueryDto,
): Promise<WorkflowSchoolPageDto> {
  if (query.cursor && !UUID.test(query.cursor)) {
    throw new BadRequestException('Invalid cursor');
  }
  const limit = limitOf(query);
  const rows = await prisma.schools.findMany({
    where: query.cursor ? { organization_id: { gt: query.cursor } } : {},
    select: {
      organization_id: true,
      name: true,
      tenants: { select: { name: true } },
    },
    orderBy: { organization_id: 'asc' },
    take: limit + 1,
  });
  const { page, meta } = pageOf(rows, limit, (r) => r.organization_id);
  return {
    pagination: 'LIVE_KEYSET',
    data: page.map((r) => ({
      organization_id: r.organization_id,
      school_name: r.name,
      tenant_name: r.tenants?.name ?? '',
    })),
    meta,
  };
}

export function listWorkflowSubjects(
  query: WorkflowPageQueryDto,
): WorkflowSubjectPageDto {
  const limit = limitOf(query);
  const rows = Object.values(WORKFLOW_TRANSITION_IDS)
    .filter((id) => !query.cursor || id > query.cursor)
    .sort()
    .slice(0, limit + 1);
  const { page, meta } = pageOf(rows, limit, (id) => id);
  return {
    pagination: 'STATIC_BOUNDED',
    data: page.map((transition_id) => ({ transition_id })),
    meta,
  };
}

export async function listTransitionRecords(
  prisma: PrismaService,
  query: WorkflowTransitionRecordsQueryDto,
): Promise<WorkflowTransitionRecordPageDto> {
  const school = await operatorSchool(prisma, query.organization_id);
  const limit = limitOf(query);
  const after = query.cursor ? decodeCursor(query.cursor) : null;
  const rows = await prisma.transition_records.findMany({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      ...(after
        ? {
            OR: [
              { created_at: { lt: after.at } },
              { created_at: after.at, id: { lt: after.id } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      aggregate_type: true,
      aggregate_id: true,
      transition_id: true,
      contract_version: true,
      base_version: true,
      result_version: true,
      intent_id: true,
      created_at: true,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const { page, meta } = pageOf(
    rows,
    limit,
    (r) => `${r.created_at.toISOString()}_${r.id}`,
  );
  return {
    pagination: 'LIVE_KEYSET',
    data: page.map((r) => ({
      ...r,
      base_version: r.base_version.toString(),
      result_version: r.result_version.toString(),
      created_at: r.created_at.toISOString(),
    })),
    meta,
  };
}
