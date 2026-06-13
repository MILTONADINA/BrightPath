import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentOwned } from './institution-student-guard';
import { validateParentChildAccess } from '../../common/guards/parent-child.guard';
import { ROLE_HIERARCHY } from '../../auth/app-roles';
import {
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
  CreateCareerAssessmentDto,
} from '../dto/institution.dto';

// A caller holding only parent/student-tier roles (hierarchy level >= 80) may
// reach only their own / their child's records. Any staff role flips this off.
function isParentOrStudentOnly(roles: string[]): boolean {
  if (roles.length === 0) return false;
  return roles.every((r) => (ROLE_HIERARCHY[r] ?? -1) >= 80);
}

@Injectable()
export class SecondaryUniversityService {
  constructor(private readonly prisma: PrismaService) {}

  // The controller does not thread req.userRoles into these read services, so
  // the horizontal-IDOR guard resolves the caller's roles itself from
  // user_roles (tenant-scoped). An explicit override short-circuits the lookup.
  private async resolveRoles(
    userId: string,
    tenantId: string,
    override?: string[],
  ): Promise<string[]> {
    if (override && override.length > 0) return override;
    // Empty roles ⇒ non-restricted (staff/internal): the guard no-ops. A real
    // STUDENT/PARENT always has a tenant user_roles row (RolesGuard authorizes
    // the route from the same table), so the IDOR check fires for them.
    const rows = await this.prisma.user_roles.findMany({
      where: { user_id: userId, tenant_id: tenantId },
      select: { role: true },
      take: 100,
    });
    return rows.map((r) => r.role);
  }

  async getUniversityApplications(
    userId: string,
    studentId?: string,
    status?: string,
    rolesOverride?: string[],
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Horizontal IDOR guard: a STUDENT/PARENT caller may only read their own (or
    // their child's) applications and must name a studentId they own; without
    // one they would otherwise see every application in the tenant.
    const roles = await this.resolveRoles(
      userId,
      profile.tenant_id,
      rolesOverride,
    );
    if (isParentOrStudentOnly(roles)) {
      if (!studentId) throw new ForbiddenException('A studentId is required');
      await validateParentChildAccess(
        this.prisma,
        userId,
        studentId,
        roles,
        profile.tenant_id,
      );
    }

    const where: Prisma.university_applicationsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (studentId) where.student_id = studentId;
    if (status && status !== 'All') where.status = status;

    return this.prisma.university_applications.findMany({
      where,
      include: { students: { include: { profiles: true } } },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createUniversityApplication(
    userId: string,
    data: CreateUniversityApplicationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    await assertStudentOwned(this.prisma, data.student_id, profile.tenant_id);
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });

    return this.prisma.university_applications.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id ?? userId,
        university_name: data.university_name,
        program_applied: data.course ?? 'General',
        status: data.status ?? 'pending',
        counselor_id: staff?.id ?? null,
      },
    });
  }

  async updateUniversityApplication(
    userId: string,
    id: string,
    data: UpdateUniversityApplicationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Tenant-scope the target before mutating (was a bare-id update → cross-tenant
    // write IDOR reachable by STUDENT). findFirst returns null for another
    // tenant's row, so we 404 without leaking existence — mirrors
    // secondary-prefect.service.ts removePrefect / jss-clubs.service.ts.
    const application = await this.prisma.university_applications.findFirst({
      where: { id, tenant_id: profile.tenant_id },
    });
    if (!application) throw new NotFoundException('Application not found');

    return this.prisma.university_applications.update({
      where: { id },
      data: { status: data.status, notes: data.notes },
    });
  }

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
    const roles = await this.resolveRoles(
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
    await assertStudentOwned(this.prisma, data.student_id, profile.tenant_id);

    return this.prisma.career_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        assessment_date: data.assessment_date
          ? new Date(data.assessment_date)
          : new Date(),
        assessment_type: data.assessment_type,
        results: data.results
          ? (JSON.parse(data.results) as Prisma.InputJsonValue)
          : {},
        recommended_careers: data.recommendations ? [data.recommendations] : [],
      },
    });
  }
}
