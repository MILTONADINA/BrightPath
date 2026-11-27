import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  assertTenantWideOrganizationScope,
} from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ListExamRegistrationsQueryDto } from './dto/university-exams.dto';

export async function assertUniversityExamStudentScope(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  studentId: string | undefined,
) {
  if (!studentId) {
    assertTenantWideOrganizationScope(
      context.organizationScope,
      'A registration without a student requires tenant-wide exam authority',
    );
    return;
  }
  const student = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: context.tenantId,
      deleted_at: null,
    },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(
    context.organizationScope,
    student.organization_id,
    'that student organization',
  );
}

export function listUniversityExamRegistrations(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  query: ListExamRegistrationsQueryDto,
) {
  const { tenantId, organizationScope } = context;
  if (organizationScope.tenantWide) {
    return prisma.university_exam_registrations.findMany({
      where: {
        tenant_id: tenantId,
        ...(query.examPeriodId ? { exam_period_id: query.examPeriodId } : {}),
        ...(query.studentId ? { student_id: query.studentId } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  const filters: Prisma.Sql[] = [
    Prisma.sql`r.tenant_id = ${tenantId}::uuid`,
    Prisma.sql`s.tenant_id = ${tenantId}::uuid`,
    // A scoped actor with no schools matches nothing; Prisma.join([]) throws.
    organizationScope.organizationIds.length === 0
      ? Prisma.sql`FALSE`
      : Prisma.sql`s.organization_id IN (${Prisma.join(
          organizationScope.organizationIds.map(
            (id) => Prisma.sql`${id}::uuid`,
          ),
        )})`,
  ];
  if (query.examPeriodId)
    filters.push(Prisma.sql`r.exam_period_id = ${query.examPeriodId}::uuid`);
  if (query.studentId)
    filters.push(Prisma.sql`r.student_id = ${query.studentId}::uuid`);
  return prisma.$queryRaw(Prisma.sql`
    SELECT r.*
    FROM "public"."university_exam_registrations" AS r
    INNER JOIN "public"."students" AS s ON s.id = r.student_id
    WHERE ${Prisma.join(filters, ' AND ')}
    ORDER BY r.created_at DESC
    LIMIT 100
  `);
}

export async function assertUniversityExamStaffScope(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  staffId: string,
) {
  const staff = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: context.tenantId,
      deleted_at: null,
      employment_status: { in: ['active', 'probation', 'on_leave'] },
    },
    select: { id: true, organization_id: true },
  });
  if (!staff) throw new NotFoundException('Staff member not found');
  assertScopeCoversOrganization(
    context.organizationScope,
    staff.organization_id,
    'that staff organization',
  );
  return staff;
}
