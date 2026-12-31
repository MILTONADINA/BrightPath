import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  ACADEMIC_VERSION_PAGE_MAX,
  academicVersionNotFound,
  academicVersionStale,
  fromDbDate,
} from './academic-version-common.helper';
import type { RecordBoundaryAssignmentListQueryDto } from './dto/record-boundary-assignment.dto';

type Db = PrismaService | Prisma.TransactionClient;

export const ASSIGNMENT_SELECT = {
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
  intent_id: true,
  intent_digest: true,
} as const;

export interface AssignmentRow {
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
  intent_id: string | null;
  intent_digest: string | null;
}

export interface AssignmentView {
  id: string;
  assignment_key: string;
  version_no: number;
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to: string | null;
  status: string;
  published_at: string;
}

export function toAssignmentView(row: AssignmentRow): AssignmentView {
  return {
    id: row.id,
    assignment_key: row.assignment_key,
    version_no: row.version_no,
    staff_id: row.staff_id,
    cohort_version_id: row.cohort_version_id,
    subject_code: row.subject_code,
    effective_from: fromDbDate(row.effective_from),
    effective_to: row.effective_to ? fromDbDate(row.effective_to) : null,
    status: row.status,
    published_at: row.published_at.toISOString(),
  };
}

export function assertAssignmentRange(
  from: string,
  to: string | undefined,
): void {
  if (to !== undefined && to < from) {
    throw new DomainException(
      ErrorCode.ACADEMIC_ASSIGNMENT_RANGE_INVALID,
      'The assignment cannot end before it starts.',
    );
  }
}

/**
 * The staff member must belong to this school and be employed for the whole range
 * (FR-001 stale employment). Employment end is the earliest recorded termination,
 * resignation or contract end; an open-ended assignment past a known end refuses.
 */
export async function assertStaffEmployedFor(
  db: Db,
  tenantId: string,
  organizationId: string,
  staffId: string,
  from: string,
  to: string | undefined,
): Promise<void> {
  const staff = await db.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: {
      hire_date: true,
      termination_date: true,
      resignation_date: true,
      contract_end_date: true,
    },
  });
  if (!staff) throw academicVersionNotFound('Staff member');
  const ends = [
    staff.termination_date,
    staff.resignation_date,
    staff.contract_end_date,
  ]
    .filter((d): d is Date => d !== null)
    .map(fromDbDate)
    .sort();
  const employmentEnd = ends[0];
  const outside =
    // An empty hire date is unknown, never a bound (feature 17 D17-HIRE-004).
    (staff.hire_date && from < fromDbDate(staff.hire_date)) ||
    (employmentEnd !== undefined && (to === undefined || to > employmentEnd));
  if (outside) {
    throw new DomainException(
      ErrorCode.ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE,
      'The assignment falls outside this staff member’s recorded employment.',
    );
  }
}

/**
 * The cohort version must be published at this school. A sibling school's cohort is
 * simply not found here, so moving an assignment across leaf schools with only
 * this school's authority is refused (BP-BLUEPRINT-0087-R01, FR-002).
 */
export async function assertPublishedCohortHere(
  db: Db,
  tenantId: string,
  organizationId: string,
  cohortVersionId: string,
): Promise<{ cohort_key: string }> {
  const cohort = await db.academic_cohort_versions.findFirst({
    where: {
      id: cohortVersionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { status: true, cohort_key: true },
  });
  if (!cohort) throw academicVersionNotFound('Cohort version');
  if (cohort.status !== 'published') throw academicVersionStale('The cohort');
  return { cohort_key: cohort.cohort_key };
}

export async function listAssignments(
  db: Db,
  tenantId: string,
  organizationId: string,
  query: RecordBoundaryAssignmentListQueryDto,
) {
  const limit = Math.min(query.limit ?? 50, ACADEMIC_VERSION_PAGE_MAX);
  const rows = await db.academic_assignment_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
      ...(query.staff_id ? { staff_id: query.staff_id } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: ASSIGNMENT_SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = (hasMore ? rows.slice(0, limit) : rows).map(toAssignmentView);
  return {
    pagination: 'LIVE_KEYSET' as const,
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
  };
}

export async function assignmentHistory(
  db: Db,
  tenantId: string,
  organizationId: string,
  assignmentKey: string,
): Promise<AssignmentView[]> {
  const rows = await db.academic_assignment_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      assignment_key: assignmentKey,
    },
    select: ASSIGNMENT_SELECT,
    orderBy: { version_no: 'desc' },
    take: ACADEMIC_VERSION_PAGE_MAX,
  });
  if (rows.length === 0) throw academicVersionNotFound('Assignment');
  return rows.map(toAssignmentView);
}
