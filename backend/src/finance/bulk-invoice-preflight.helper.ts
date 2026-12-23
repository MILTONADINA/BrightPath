import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  resolveActorCapabilityOrganizationScope,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import type { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  assertBulkInvoiceApplicability,
  type BulkFeeStructure,
} from './bulk-invoice-applicability.helper';

export const BULK_INVOICE_ROLES = ['admin', 'finance', 'bursar'] as const;

export type { BulkFeeStructure } from './bulk-invoice-applicability.helper';

export async function resolveBulkInvoicePreflight(args: {
  prisma: PrismaService;
  tenantId: string;
  userId: string;
  dto: BulkInvoiceDto;
  authorizedRoleRows?: readonly ActorRoleRow[];
}): Promise<{
  structures: BulkFeeStructure[];
  currency: string;
  scope: ReturnType<typeof scopeFromRoleRows>;
  version: FrozenBulkFeeVersion;
}> {
  const { prisma, tenantId, userId, dto } = args;
  const studentIds = [...new Set(dto.studentIds)];
  const feeIds = [...new Set(dto.feeStructureIds)];
  if (
    studentIds.length === 0 ||
    studentIds.length !== dto.studentIds.length ||
    feeIds.length === 0 ||
    feeIds.length !== dto.feeStructureIds.length
  ) {
    throw new BadRequestException(
      'Student and fee selections must be non-empty and contain unique IDs',
    );
  }

  const scope = args.authorizedRoleRows?.length
    ? scopeFromRoleRows(args.authorizedRoleRows)
    : await resolveActorCapabilityOrganizationScope(
        prisma,
        tenantId,
        userId,
        BULK_INVOICE_ROLES,
      );
  const [academicYear, term, structures, students, version] = await Promise.all(
    [
      prisma.academic_years.findFirst({
        where: { id: dto.academicYearId, tenant_id: tenantId },
        select: { id: true },
      }),
      dto.termId
        ? prisma.terms.findFirst({
            where: {
              id: dto.termId,
              tenant_id: tenantId,
              academic_year_id: dto.academicYearId,
            },
            select: { id: true },
          })
        : Promise.resolve({ id: null }),
      prisma.fee_structures.findMany({
        where: {
          id: { in: feeIds },
          tenant_id: tenantId,
          is_active: true,
          deleted_at: null,
        },
        select: {
          id: true,
          name: true,
          amount: true,
          academic_year_id: true,
          organization_id: true,
          grade_level_id: true,
        },
        take: feeIds.length,
      }),
      prisma.students.findMany({
        where: {
          id: { in: studentIds },
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true, organization_id: true },
        take: studentIds.length,
      }),
      resolveFrozenFeeVersion(prisma, tenantId, scope, {
        academicYearId: dto.academicYearId,
        feeIds,
      }),
    ],
  );

  if (!academicYear) throw new NotFoundException('Academic year not found');
  if (dto.termId && !term) {
    throw new BadRequestException(
      'Term does not belong to the selected academic year',
    );
  }
  if (
    structures.length !== feeIds.length ||
    structures.some(
      (structure) => structure.academic_year_id !== dto.academicYearId,
    )
  ) {
    throw new BadRequestException(
      'Every selected fee must be active and belong to the academic year',
    );
  }
  if (students.length !== studentIds.length) {
    throw new NotFoundException('One or more students were not found');
  }

  assertStudentsInVersionSchool(students, version);
  const needsGradeProof =
    version.cohortGradeLevelId !== null ||
    structures.some((structure) => structure.grade_level_id != null);
  const enrollments = needsGradeProof
    ? await readCompleteSet(
        'bulk invoice live enrollment applicability',
        (take, cursorId) =>
          prisma.student_enrollments.findMany({
            where: {
              tenant_id: tenantId,
              student_id: { in: studentIds },
              academic_year_id: dto.academicYearId,
              ...(dto.termId ? { term_id: dto.termId } : {}),
              status: { in: ENROLLED_STATUSES },
              deleted_at: null,
            },
            select: { id: true, student_id: true, grade_level_id: true },
            orderBy: { id: 'asc' },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
          }),
        { pageSize: 200, ceiling: 5_000 },
      )
    : [];
  assertBulkInvoiceApplicability({ scope, students, structures, enrollments });
  assertVersionCohort(students, enrollments, version);
  return { structures, currency: version.currency, scope, version };
}

/** The published, frozen fee-policy version a bulk run issues from (US-19.2). */
export interface FrozenBulkFeeVersion {
  id: string;
  organizationId: string;
  currency: string;
  cohortGradeLevelId: string | null;
  /** Frozen exact amount and name per fee structure id. */
  lines: Map<string, { name: string; amount: string }>;
}

const EXACT_MONEY = /^(0|[1-9]\d{0,12})\.\d{2}$/;

function refuseVersion(message: string): never {
  throw new BadRequestException(message);
}

/**
 * Invoices issue only from a PUBLISHED fee-policy version (O-19-1,
 * BP-BLUEPRINT-0251-R01-AC-001): exactly one policy's latest published
 * version of one school must cover exactly the selected fees. A draft never
 * matches, a tenant-wide version never matches, and the version's own
 * currency is used; no tenant or compiled-in default currency is applied.
 */
export async function resolveFrozenFeeVersion(
  prisma: Pick<PrismaService, 'fee_policy_versions'>,
  tenantId: string,
  scope: ReturnType<typeof scopeFromRoleRows>,
  args: { academicYearId: string; feeIds: string[] },
): Promise<FrozenBulkFeeVersion> {
  const rows = await prisma.fee_policy_versions.findMany({
    where: {
      tenant_id: tenantId,
      academic_year_id: args.academicYearId,
      status: 'published',
      organization_id: scope.tenantWide
        ? { not: null }
        : { in: scope.organizationIds },
      fee_structure_ids: { hasEvery: args.feeIds },
      // This route bills structures only, so a version that also holds items
      // would be under-billed here (features/feature-19 FR-019.a).
      fee_item_ids: { isEmpty: true },
    },
    orderBy: [{ policy_id: 'asc' }, { version_no: 'desc' }],
    take: 50,
  });
  const wanted = [...args.feeIds].sort().join(',');
  const latestByPolicy = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if (!latestByPolicy.has(row.policy_id))
      latestByPolicy.set(row.policy_id, row);
  }
  const matches = [...latestByPolicy.values()].filter(
    (row) => [...row.fee_structure_ids].sort().join(',') === wanted,
  );
  if (matches.length !== 1) {
    refuseVersion(
      matches.length === 0
        ? 'Bulk invoicing needs a published fee-policy version covering exactly these fees'
        : 'More than one published fee-policy version covers these fees; issue from one version',
    );
  }
  const row = matches[0];
  if (
    !row.organization_id ||
    !row.currency ||
    !/^[A-Z]{3}$/.test(row.currency)
  ) {
    refuseVersion('The published fee-policy version has no school or currency');
  }
  const lines = new Map<string, { name: string; amount: string }>();
  for (const entry of Array.isArray(row.lines) ? row.lines : []) {
    const line = (entry ?? {}) as Record<string, Prisma.JsonValue>;
    if (
      typeof line.fee_structure_id === 'string' &&
      typeof line.name === 'string' &&
      typeof line.amount === 'string' &&
      EXACT_MONEY.test(line.amount)
    ) {
      lines.set(line.fee_structure_id, {
        name: line.name,
        amount: line.amount,
      });
    }
  }
  if (
    lines.size !== args.feeIds.length ||
    args.feeIds.some((id) => !lines.has(id))
  ) {
    refuseVersion(
      'The published fee-policy version has no frozen line for a selected fee',
    );
  }
  return {
    id: row.id,
    organizationId: row.organization_id,
    currency: row.currency,
    cohortGradeLevelId: row.cohort_all_grades
      ? null
      : row.cohort_grade_level_id,
    lines,
  };
}

function assertStudentsInVersionSchool(
  students: Array<{ organization_id: string | null }>,
  version: FrozenBulkFeeVersion,
) {
  if (students.some((s) => s.organization_id !== version.organizationId)) {
    refuseVersion(
      'A selected student is outside the fee-policy version school',
    );
  }
}

/** Every learner must hold exactly one live enrolment in the version's cohort grade. */
function assertVersionCohort(
  students: Array<{ id: string }>,
  enrollments: Array<{ student_id: string; grade_level_id: string }>,
  version: FrozenBulkFeeVersion,
) {
  if (version.cohortGradeLevelId === null) return;
  for (const student of students) {
    const grades = enrollments.filter((e) => e.student_id === student.id);
    if (
      grades.length !== 1 ||
      grades[0].grade_level_id !== version.cohortGradeLevelId
    ) {
      refuseVersion(
        'A selected student is outside the fee-policy version cohort',
      );
    }
  }
}
