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
  resolveRestrictedRoles as rolesFor,
  decisionStatus,
  decisionUpdatePatch,
} from './secondary-university-idor-guard';
import { assertStudentReachableByActor as assertReachable } from './student-school-access.helper';
import {
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
} from '../dto/institution.dto';
import { createOrReturnByClientId } from './client-idempotency.helper';
import {
  CAREER_STAFF_ROLES as STAFF,
  resolveCareerStaffScope as staffScopeFor,
  studentSchoolScopeWhere as staffSchoolWhere,
} from './secondary-career-scope.helper';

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
    const tenantId = profile.tenant_id;

    // Horizontal IDOR guard: a STUDENT/PARENT caller may only read their own (or
    // their child's) applications and must name a studentId they own; without
    // one they would otherwise see every application in the tenant.
    const roles = await rolesFor(this.prisma, userId, tenantId, rolesOverride);
    if (isParentOrStudentOnly(roles)) {
      if (!studentId) throw new ForbiddenException('A studentId is required');
      await validateParentChildAccess(
        this.prisma,
        userId,
        studentId,
        roles,
        tenantId,
      );
    }

    // SEC-F8 sibling: staff see only their own schools' applicants (ADR-006).
    const where: Prisma.university_applicationsWhereInput =
      isParentOrStudentOnly(roles)
        ? { tenant_id: tenantId }
        : staffSchoolWhere(
            tenantId,
            await staffScopeFor(this.prisma, tenantId, userId),
          );
    if (studentId) where.student_id = studentId;
    if (status && status !== 'All') where.status = status;

    return this.prisma.university_applications.findMany({
      where,
      include: {
        // PII clamp: NEVER project date_of_birth / national_id / guardian_* /
        // address. Only the student identity fields the applications UI renders.
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createUniversityApplication(
    userId: string,
    data: CreateUniversityApplicationDto,
    rolesOverride?: string[],
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    const tenantId = profile.tenant_id;
    await assertStudentOwned(this.prisma, data.student_id, tenantId);

    // Horizontal IDOR guard: this POST is @Roles(... STUDENT) with no
    // ParentChildGuard and assertStudentOwned only checks tenant membership (not
    // caller ownership). Without this a STUDENT/PARENT could POST a peer's
    // student_id and create a university application in that peer's name (later
    // surfaced via getUniversityApplications include:{students:{profiles}}). A
    // parent/student-only caller may create only their own / their child's
    // application; a staff caller only for a learner in its own school
    // (SEC-F8-SIB, ADR-006). Mirrors updateUniversityApplication (R64).
    const roles = await rolesFor(this.prisma, userId, tenantId, rolesOverride);
    await assertReachable(this.prisma, tenantId, userId, data.student_id ?? userId, STAFF, rolesOverride); // prettier-ignore

    const resolvedStudentId = data.student_id ?? userId;
    const program = data.program_applied ?? data.course ?? 'General';
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId },
    });

    return createOrReturnByClientId(
      () => this.prisma.university_applications.create({ data: {
        id: data.id, tenant_id: tenantId, student_id: resolvedStudentId,
        university_name: data.university_name, country: data.country ?? null,
        program_applied: program,
        application_date: data.application_date ? new Date(data.application_date) : null,
        // Only staff may author the admissions decision field.
        status: decisionStatus(roles, data.status),
        counselor_id: staff?.id ?? null,
      } }), // prettier-ignore
      () =>
        this.prisma.university_applications.findFirst({
          where: { id: data.id, tenant_id: tenantId },
        }),
    );
  }

  async updateUniversityApplication(
    userId: string,
    id: string,
    data: UpdateUniversityApplicationDto,
    rolesOverride?: string[],
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    const tenantId = profile.tenant_id;

    // Tenant-scope the target before mutating (was a bare-id update → cross-tenant
    // write IDOR reachable by STUDENT). findFirst returns null for another
    // tenant's row, so we 404 without leaking existence — mirrors
    // secondary-prefect.service.ts removePrefect / jss-clubs.service.ts.
    const application = await this.prisma.university_applications.findFirst({
      where: { id, tenant_id: tenantId },
      select: { student_id: true },
    });
    if (!application) throw new NotFoundException('Application not found');

    // Horizontal IDOR guard: tenant-scope alone still lets a STUDENT/PARENT
    // enumerate any in-tenant application id and overwrite its status/notes
    // (e.g. a peer's status → 'rejected', or counselor notes). A parent/student
    // -only caller may mutate only their own / their child's application; staff
    // only one of a learner in its own school (SEC-F8-SIB, ADR-006).
    const roles = await rolesFor(this.prisma, userId, tenantId, rolesOverride);
    await assertReachable(this.prisma, tenantId, userId, application.student_id, STAFF, rolesOverride); // prettier-ignore

    // Mass-assignment guard: parent/student-only callers may edit notes but NOT
    // the admissions decision `status` (only staff/counselors author it).
    return this.prisma.university_applications.update({
      where: { id, tenant_id: tenantId },
      data: decisionUpdatePatch(roles, data),
    });
  }
}
