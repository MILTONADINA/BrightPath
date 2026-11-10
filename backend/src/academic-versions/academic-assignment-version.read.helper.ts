import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { pageWindow } from './academic-version-scope.helper';
import { toDateOnly } from './academic-version-intent.helper';
import { ListAssignmentHistoryQueryDto } from './dto/assignment-version.dto';

type Db = Prisma.TransactionClient;

const ASSIGNMENT_SELECT = {
  id: true,
  assignment_key: true,
  version_no: true,
  staff_id: true,
  cohort_version_id: true,
  subject_code: true,
  effective_from: true,
  effective_to: true,
  status: true,
  published_at: true,
} as const;

type AssignmentRow = {
  id: string;
  assignment_key: string;
  version_no: number;
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: Date;
  effective_to: Date | null;
  status: string;
  published_at: Date;
};

function shapeAssignment(row: AssignmentRow) {
  return {
    id: row.id,
    assignment_key: row.assignment_key,
    version_no: row.version_no,
    staff_id: row.staff_id,
    cohort_version_id: row.cohort_version_id,
    subject_code: row.subject_code,
    effective_from: toDateOnly(row.effective_from),
    effective_to: toDateOnly(row.effective_to),
    status: row.status,
    published_at: row.published_at.toISOString(),
  };
}

/** One assignment version, scoped to tenant and school. */
export async function loadAssignmentVersion(
  db: Db,
  tenantId: string,
  organizationId: string,
  versionId: string,
) {
  const row = await db.academic_assignment_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: ASSIGNMENT_SELECT,
  });
  if (!row) throw new NotFoundException('academic.assignment_not_found');
  return shapeAssignment(row);
}

/** Every version of one assignment, newest first; max 100 per page. */
export async function listAssignmentHistory(
  prisma: PrismaService,
  tenantId: string,
  assignmentKey: string,
  query: ListAssignmentHistoryQueryDto,
) {
  const where = {
    tenant_id: tenantId,
    organization_id: query.organization_id,
    assignment_key: assignmentKey,
  };
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  const [rows, total] = await Promise.all([
    prisma.academic_assignment_versions.findMany({
      where,
      orderBy: { version_no: 'desc' },
      ...pageWindow(page, limit),
      select: ASSIGNMENT_SELECT,
    }),
    prisma.academic_assignment_versions.count({ where }),
  ]);
  return { items: rows.map(shapeAssignment), total, page, limit };
}
