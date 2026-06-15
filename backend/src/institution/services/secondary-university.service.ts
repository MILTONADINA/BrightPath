import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentOwned } from './institution-student-guard';
import { validateParentChildAccess } from '../../common/guards/parent-child.guard';
import {
  isParentOrStudentOnly,
  resolveRestrictedRoles,
  assertOwnStudentScope,
} from './secondary-university-idor-guard';
import {
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
  CreateCareerAssessmentDto,
} from '../dto/institution.dto';

@Injectable()
export class SecondaryUniversityService {
  constructor(private readonly prisma: PrismaService) {}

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
    const roles = await resolveRestrictedRoles(
      this.prisma,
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
      select: { student_id: true },
    });
    if (!application) throw new NotFoundException('Application not found');

    // Horizontal IDOR guard: tenant-scope alone still lets a STUDENT/PARENT
    // enumerate any in-tenant application id and overwrite its status/notes
    // (e.g. a peer's status → 'rejected', or counselor notes). A parent/student
    // -only caller may mutate only their own / their child's application; staff
    // short-circuit. Mirrors the read-side guard above.
    const roles = await resolveRestrictedRoles(
      this.prisma,
      userId,
      profile.tenant_id,
    );
    await assertOwnStudentScope(
      this.prisma,
      userId,
      application.student_id,
      roles,
      profile.tenant_id,
    );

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
