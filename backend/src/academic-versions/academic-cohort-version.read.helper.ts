import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { pageWindow } from './academic-version-scope.helper';
import { ListCohortHistoryQueryDto } from './dto/cohort-version.dto';

type Db = Prisma.TransactionClient;

/** One cohort version, scoped to tenant and school. */
export async function loadCohortVersion(
  db: Db,
  tenantId: string,
  organizationId: string,
  versionId: string,
) {
  const row = await db.academic_cohort_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: COHORT_SELECT,
  });
  if (!row) throw new NotFoundException('academic.cohort_not_found');
  return shapeCohort(row);
}

/** Paginated history of one cohort (every version, newest first; max 100 per page). */
export async function listCohortHistory(
  prisma: PrismaService,
  tenantId: string,
  cohortKey: string,
  query: ListCohortHistoryQueryDto,
) {
  const where = {
    tenant_id: tenantId,
    organization_id: query.organization_id,
    cohort_key: cohortKey,
  };
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  const [rows, total] = await Promise.all([
    prisma.academic_cohort_versions.findMany({
      where,
      orderBy: { version_no: 'desc' },
      ...pageWindow(page, limit),
      select: COHORT_SELECT,
    }),
    prisma.academic_cohort_versions.count({ where }),
  ]);
  return { items: rows.map(shapeCohort), total, page, limit };
}

const COHORT_SELECT = {
  id: true,
  cohort_key: true,
  version_no: true,
  calendar_version_id: true,
  name: true,
  level_code: true,
  capacity: true,
  status: true,
  published_at: true,
} as const;

function shapeCohort(row: {
  id: string;
  cohort_key: string;
  version_no: number;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
  status: string;
  published_at: Date | null;
}) {
  return {
    id: row.id,
    cohort_key: row.cohort_key,
    version_no: row.version_no,
    calendar_version_id: row.calendar_version_id,
    name: row.name,
    level_code: row.level_code,
    capacity: row.capacity,
    status: row.status,
    published_at: row.published_at?.toISOString() ?? null,
  };
}
