import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentOwned } from './institution-student-guard';
import { validateParentChildAccess } from '../../common/guards/parent-child.guard';
import { resolveRestrictedRoles } from './secondary-university-idor-guard';
import { CreateCareerAssessmentDto } from '../dto/institution.dto';

/**
 * Per-student career-assessment read/write, split out of
 * SecondaryUniversityService so each file stays under the backend god-file line
 * limit. The per-student GET is horizontal-IDOR guarded (a STUDENT/PARENT may
 * only read their own / their child's assessments); the write is staff-only at
 * the controller (@Roles(ADMIN, TEACHER)) so a tenant-membership FK check on the
 * client student_id is sufficient. tenant_id is always resolved from the JWT.
 */
@Injectable()
export class SecondaryCareerAssessmentService {
  constructor(private readonly prisma: PrismaService) {}

  async getCareerAssessments(
    userId: string,
    studentId: string,
    rolesOverride?: string[],
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Horizontal IDOR guard: a STUDENT/PARENT may only read their own / their
    // child's assessments. Staff short-circuit inside the helper.
    const roles = await resolveRestrictedRoles(
      this.prisma,
      userId,
      profile.tenant_id,
      rolesOverride,
    );
    await validateParentChildAccess(
      this.prisma,
      userId,
      studentId,
      roles,
      profile.tenant_id,
    );

    return this.prisma.career_assessments.findMany({
      where: { tenant_id: profile.tenant_id, student_id: studentId },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async createCareerAssessment(
    userId: string,
    data: CreateCareerAssessmentDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    // Staff-only route (@Roles(ADMIN, TEACHER)): a tenant-membership FK check on
    // the client student_id is sufficient — no caller-self scope needed.
    await assertStudentOwned(this.prisma, data.student_id, profile.tenant_id);

    // assessed_by is a FK to staff (NOT profiles): resolve the caller's staff
    // row in-tenant and stamp it server-side. Leave null when the counselor has
    // no staff record (the column is nullable) rather than breaking the FK.
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: profile.tenant_id },
      select: { id: true },
    });

    const recommendedCareers =
      data.recommended_careers && data.recommended_careers.length > 0
        ? data.recommended_careers
        : data.recommendations
          ? [data.recommendations]
          : [];

    // The DTO only promises `@IsString()` for results, so a free-form note (e.g.
    // 'Strong in sciences') is a valid payload. Parse defensively: wrap any
    // non-JSON string as { note } instead of letting JSON.parse throw a 500.
    let parsedResults: Prisma.InputJsonValue = {};
    if (data.results) {
      try {
        parsedResults = JSON.parse(data.results) as Prisma.InputJsonValue;
      } catch {
        parsedResults = { note: data.results };
      }
    }

    return this.prisma.career_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        assessment_date: data.assessment_date
          ? new Date(data.assessment_date)
          : new Date(),
        assessment_type: data.assessment_type,
        results: parsedResults,
        recommended_careers: recommendedCareers,
        counselor_notes: data.counselor_notes ?? null,
        assessed_by: staff?.id ?? null,
      },
    });
  }
}
