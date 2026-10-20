import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentRelationScope } from '../common/student-relation-scope.helper';

/**
 * StudentEnrollmentsCompatService — backs the portal's legacy flat-array
 * GET /student-enrollments endpoint (used by the fee export dialogs to map a
 * class to its student ids). Returns a plain array, not a paginated envelope.
 */
@Injectable()
export class StudentEnrollmentsCompatService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters?: { classSectionId?: string; status?: string },
  ) {
    const where: Prisma.student_enrollmentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...studentRelationScope(tenantId, scope),
    };
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.status) where.status = filters.status;

    return this.prisma.student_enrollments.findMany({
      where,
      take: 1000,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        student_id: true,
        class_section_id: true,
        academic_year_id: true,
        grade_level_id: true,
        status: true,
        enrollment_date: true,
      },
    });
  }
}
