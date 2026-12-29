import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { CompetencyAssessmentCaller } from './tvet-assessment-ownership';
import {
  MISSING_TVET_ACTOR,
  TVET_ASSESSMENT_WRITE_ROLES,
  competencyUnitOrganizationWhere,
  programOrganizationWhere,
  resolveTvetOrganizationScope,
} from './tvet-organization-scope.helper';

interface CompetencyAssessmentTarget {
  tenant_id: string;
  student_id: string;
  unit_id: string;
  enrollment_id: string;
}

interface CountRow {
  count: bigint | number | null;
}

/** Assessment instructors and teachers need assignment checks; elevated
 * curriculum leaders remain exempt. RolesGuard supplies the roles that
 * authorized the current route, so unrelated roles cannot bypass the boundary. */
export function isInstructorOnlyCaller(
  caller?: CompetencyAssessmentCaller,
): boolean {
  const roles = (caller?.roles ?? []).map(normalizeRole);
  // FR-009.b: a request caller with no role is not an exempt leader.
  if (caller && roles.length === 0) return true;
  return (
    (roles.includes(APP_ROLES.INSTRUCTOR) ||
      roles.includes(APP_ROLES.TEACHER)) &&
    !roles.some((role) =>
      [
        APP_ROLES.ADMIN,
        APP_ROLES.PRINCIPAL,
        APP_ROLES.TVET_PRINCIPAL,
        APP_ROLES.HOD_TVET,
      ].includes(role as never),
    )
  );
}

/** Require an active, tenant-scoped unit assignment for an instructor write. */
export async function assertInstructorAssignedToUnit(
  prisma: PrismaService,
  tenantId: string,
  unitId: string,
  caller?: CompetencyAssessmentCaller,
): Promise<void> {
  if (!isInstructorOnlyCaller(caller)) return;
  const assignment = await prisma.tvet_unit_instructor_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      competency_unit_id: unitId,
      instructor_id: caller!.userId,
      is_active: true,
    },
    select: { id: true },
  });
  if (!assignment) {
    throw new ForbiddenException(
      'You can only assess trainees in your assigned competency units',
    );
  }
}

/** Validate all client FKs as one coherent tenant-owned assessment target. */
export async function assertCompetencyAssessmentTarget(
  prisma: PrismaService,
  data: CompetencyAssessmentTarget,
  caller?: CompetencyAssessmentCaller,
): Promise<void> {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    data.tenant_id,
    caller?.actorUserId ?? MISSING_TVET_ACTOR,
    TVET_ASSESSMENT_WRITE_ROLES,
  );
  const [student, unit, enrollment] = await Promise.all([
    prisma.students.findFirst({
      where: {
        id: data.student_id,
        tenant_id: data.tenant_id,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      select: { id: true, organization_id: true },
    }),
    prisma.competency_units.findFirst({
      where: {
        id: data.unit_id,
        tenant_id: data.tenant_id,
        ...competencyUnitOrganizationWhere(scope),
      },
      select: {
        id: true,
        program_id: true,
        programs: { select: { organization_id: true } },
      },
    }),
    prisma.student_program_enrollments.findFirst({
      where: {
        id: data.enrollment_id,
        tenant_id: data.tenant_id,
        programs: programOrganizationWhere(scope),
      },
      select: {
        id: true,
        student_id: true,
        program_id: true,
        programs: { select: { organization_id: true } },
      },
    }),
  ]);
  if (!student)
    throw new NotFoundException(`Student ${data.student_id} not found`);
  if (!unit)
    throw new NotFoundException(`Competency unit ${data.unit_id} not found`);
  if (
    !enrollment ||
    enrollment.student_id !== data.student_id ||
    enrollment.program_id !== unit.program_id ||
    student.organization_id !== unit.programs.organization_id ||
    enrollment.programs.organization_id !== unit.programs.organization_id
  ) {
    throw new NotFoundException(
      `Enrollment ${data.enrollment_id} not found for student and unit`,
    );
  }
  await assertInstructorAssignedToUnit(
    prisma,
    data.tenant_id,
    data.unit_id,
    caller,
  );
}

/** Dashboard unit list: direct active assignments, never inferred from grades. */
export async function findInstructorAssignedUnits(
  prisma: PrismaService,
  tenantId: string,
  instructorId: string,
) {
  const unitIds = new Set<string>();
  let scannedAssignments = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const assignments: Array<{ id: string; competency_unit_id: string }> =
      await prisma.tvet_unit_instructor_assignments.findMany({
        // prisma-scan-allow-unbounded: take:100 plus a stable id cursor are
        // exhausted; INV-TRUTH-004 forbids Prisma's in-memory `distinct` from
        // letting duplicate assignment rows consume the authoritative cap.
        where: {
          tenant_id: tenantId,
          instructor_id: instructorId,
          is_active: true,
          competency_units: { tenant_id: tenantId },
        },
        select: { id: true, competency_unit_id: true },
        orderBy: { id: 'asc' },
        take: 100,
        ...createdAtCursorArgs(cursor),
      });
    assertMaterializationWithinLimit(
      scannedAssignments,
      assignments.length,
      'TVET instructor unit assignments',
    );
    scannedAssignments += assignments.length;
    for (const assignment of assignments) {
      unitIds.add(assignment.competency_unit_id);
    }
    if (assignments.length < 100) break;
    cursor = { id: assignments[assignments.length - 1].id };
  }
  const assignedUnitIds = [...unitIds];
  if (assignedUnitIds.length === 0) return [];
  return prisma.competency_units.findMany({
    where: { tenant_id: tenantId, id: { in: assignedUnitIds } },
    include: { programs: true },
    // INV-TRUTH-004: competency_units.id is unique, so the distinct assignment
    // ID list exactly bounds this final lookup without a second fixed cap.
    take: assignedUnitIds.length,
  });
}

/** Full-set distinct trainee count across the instructor's active unit programs. */
export async function countInstructorTrainees(
  prisma: PrismaService,
  tenantId: string,
  instructorId: string,
): Promise<number> {
  const [row] = await prisma.$queryRaw<CountRow[]>(Prisma.sql`
    SELECT COUNT(DISTINCT e.student_id)::int AS count
    FROM student_program_enrollments e
    JOIN competency_units u
      ON u.program_id = e.program_id AND u.tenant_id = e.tenant_id
    JOIN tvet_unit_instructor_assignments a
      ON a.competency_unit_id = u.id AND a.tenant_id = u.tenant_id
    WHERE e.tenant_id = ${tenantId}::uuid
      AND u.tenant_id = ${tenantId}::uuid
      AND a.tenant_id = ${tenantId}::uuid
      AND a.instructor_id = ${instructorId}::uuid
      AND a.is_active = true
      AND e.status = 'active'
  `);
  return Number(row?.count) || 0;
}

/** Pending logbooks only for trainees in the instructor's assigned programs. */
export async function countInstructorPendingLogbooks(
  prisma: PrismaService,
  tenantId: string,
  instructorId: string,
): Promise<number> {
  const [row] = await prisma.$queryRaw<CountRow[]>(Prisma.sql`
    SELECT COUNT(DISTINCT l.id)::int AS count
    FROM attachment_logbooks l
    JOIN industry_attachments ia
      ON ia.id = l.attachment_id AND ia.tenant_id = l.tenant_id
    JOIN student_program_enrollments e
      ON e.id = ia.enrollment_id AND e.tenant_id = ia.tenant_id
    JOIN competency_units u
      ON u.program_id = e.program_id AND u.tenant_id = e.tenant_id
    JOIN tvet_unit_instructor_assignments a
      ON a.competency_unit_id = u.id AND a.tenant_id = u.tenant_id
    WHERE l.tenant_id = ${tenantId}::uuid
      AND ia.tenant_id = ${tenantId}::uuid
      AND e.tenant_id = ${tenantId}::uuid
      AND u.tenant_id = ${tenantId}::uuid
      AND a.tenant_id = ${tenantId}::uuid
      AND a.instructor_id = ${instructorId}::uuid
      AND a.is_active = true
      AND l.supervisor_comments IS NULL
  `);
  return Number(row?.count) || 0;
}
