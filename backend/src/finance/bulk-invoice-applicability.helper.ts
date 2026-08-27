import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertScopeCoversOrganization,
  scopeCoversRecordOrganization,
} from '../common/organization-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

export type BulkFeeStructure = {
  id: string;
  name: string;
  amount: unknown;
  academic_year_id: string;
  organization_id: string | null;
  grade_level_id: string | null;
};

type BulkStudent = { id: string; organization_id: string | null };
type BulkEnrollment = { student_id: string; grade_level_id: string };

export function assertBulkInvoiceApplicability(args: {
  scope: ActorOrganizationScope;
  students: BulkStudent[];
  structures: BulkFeeStructure[];
  enrollments: BulkEnrollment[];
}) {
  const liveGrades = new Map<string, Set<string>>();
  for (const enrollment of args.enrollments) {
    const grades = liveGrades.get(enrollment.student_id) ?? new Set<string>();
    grades.add(enrollment.grade_level_id);
    liveGrades.set(enrollment.student_id, grades);
  }

  for (const student of args.students) {
    assertScopeCoversOrganization(
      args.scope,
      student.organization_id,
      'the invoice student school',
    );
    for (const structure of args.structures) {
      if (
        !scopeCoversRecordOrganization(args.scope, structure.organization_id)
      ) {
        throw new BadRequestException(
          'A selected fee is outside your authorized school scope',
        );
      }
      if (
        structure.organization_id !== null &&
        structure.organization_id !== student.organization_id
      ) {
        throw new BadRequestException(
          'A school-specific fee cannot be applied to another school student',
        );
      }
      if (
        structure.grade_level_id != null &&
        (liveGrades.get(student.id)?.size !== 1 ||
          !liveGrades.get(student.id)?.has(structure.grade_level_id))
      ) {
        throw new BadRequestException(
          'A grade-specific fee cannot be applied outside the student live enrollment grade',
        );
      }
    }
  }
}

const exactMoney = (value: unknown) =>
  new Prisma.Decimal(value as Prisma.Decimal.Value).toDecimalPlaces(2);

type LockedFee = BulkFeeStructure & {
  is_active: boolean;
  deleted_at: Date | null;
};

type LockedEnrollment = BulkEnrollment & {
  status: string;
  deleted_at: Date | null;
};

async function lockStudent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
): Promise<BulkStudent> {
  const rows = await tx.$queryRaw<
    Array<BulkStudent & { deleted_at: Date | null }>
  >(
    Prisma.sql`
      SELECT id, organization_id, deleted_at
      FROM students
      WHERE id = ${studentId}::uuid
        AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `,
  );
  const student = rows[0];
  if (!student || student.deleted_at !== null) {
    throw new NotFoundException('Invoice student is no longer active');
  }
  return student;
}

/**
 * Authoritative applicability proof for a bulk invoice write. Every mutable
 * row that drives the decision is read with a write lock in the SAME
 * transaction as the invoice insert/amendment. A waiter therefore observes
 * the winner's committed grade/school/fee state before it may write debt.
 */
export async function assertBulkInvoiceApplicabilityLocked(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    studentId: string;
    academicYearId: string;
    termId?: string;
    structures: BulkFeeStructure[];
    scope: ActorOrganizationScope;
    lockedStudent?: BulkStudent;
  },
) {
  const student =
    args.lockedStudent ??
    (await lockStudent(tx, args.tenantId, args.studentId));
  const feeIds = args.structures.map(({ id }) => id).sort();
  const lockedFees = await tx.$queryRaw<LockedFee[]>(Prisma.sql`
    SELECT id, name, amount, academic_year_id, organization_id,
           grade_level_id, is_active, deleted_at
    FROM fee_structures
    WHERE tenant_id = ${args.tenantId}::uuid
      AND id IN (${Prisma.join(feeIds.map((id) => Prisma.sql`${id}::uuid`))})
    ORDER BY id
    FOR UPDATE
  `);
  const byId = new Map(lockedFees.map((fee) => [fee.id, fee]));
  for (const expected of args.structures) {
    const current = byId.get(expected.id);
    if (
      !current ||
      !current.is_active ||
      current.deleted_at !== null ||
      current.academic_year_id !== args.academicYearId ||
      current.name !== expected.name ||
      !exactMoney(current.amount).equals(exactMoney(expected.amount)) ||
      current.organization_id !== (expected.organization_id ?? null) ||
      current.grade_level_id !== (expected.grade_level_id ?? null)
    ) {
      throw new BadRequestException(
        'A selected fee changed before the bulk invoice was written; retry the operation',
      );
    }
  }

  let enrollments: BulkEnrollment[] = [];
  if (lockedFees.some(({ grade_level_id }) => grade_level_id !== null)) {
    const termPredicate = args.termId
      ? Prisma.sql`AND term_id = ${args.termId}::uuid`
      : Prisma.empty;
    const lockedEnrollments = await tx.$queryRaw<LockedEnrollment[]>(Prisma.sql`
      SELECT student_id, grade_level_id, status, deleted_at
      FROM student_enrollments
      WHERE tenant_id = ${args.tenantId}::uuid
        AND student_id = ${args.studentId}::uuid
        AND academic_year_id = ${args.academicYearId}::uuid
        ${termPredicate}
      ORDER BY id
      FOR UPDATE
    `);
    enrollments = lockedEnrollments.filter(
      (row) =>
        row.deleted_at === null && ENROLLED_STATUSES.includes(row.status),
    );
  }
  assertBulkInvoiceApplicability({
    scope: args.scope,
    students: [student],
    structures: lockedFees,
    enrollments,
  });
}
