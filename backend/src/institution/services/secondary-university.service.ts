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
  assertOwnStudentScope,
  decisionStatus,
  decisionUpdatePatch,
} from './secondary-university-idor-guard';
import {
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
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

    const where: Prisma.university_applicationsWhereInput = {
      tenant_id: tenantId,
    };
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
    // application; staff short-circuit. Mirrors updateUniversityApplication (R64).
    const roles = await rolesFor(this.prisma, userId, tenantId, rolesOverride);
    await assertOwnStudentScope(
      this.prisma,
      userId,
      data.student_id ?? userId,
      roles,
      tenantId,
    );

    // R86-02: idempotency BEFORE the create — university_applications has no
    // natural @@unique, so a retry/double-click/offline-replay would insert a
    // duplicate application row (later surfaced/counted via getUniversityApplications).
    // Dedup on the tenant-scoped natural key as STORED: (tenant_id, student_id,
    // university_name, program_applied) — program_applied is fed by the DTO's
    // `program_applied` (the field the portal sends) and falls back to the legacy
    // `course` alias (default 'General'). Tenant-scoped because the Prisma DB
    // role bypasses RLS. Mirrors jss-assessments.createAssessment.
    const resolvedStudentId = data.student_id ?? userId;
    const program = data.program_applied ?? data.course ?? 'General';
    const existing = await this.prisma.university_applications.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: resolvedStudentId,
        university_name: data.university_name,
        program_applied: program,
      },
    });
    if (existing) return existing;

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });

    return this.prisma.university_applications.create({
      data: {
        tenant_id: tenantId,
        student_id: resolvedStudentId,
        university_name: data.university_name,
        country: data.country ?? null,
        program_applied: program,
        application_date: data.application_date
          ? new Date(data.application_date)
          : null,
        // Mass-assignment guard: `status` is the admissions DECISION field; a
        // parent/student-only caller is forced to 'pending', only staff author it.
        status: decisionStatus(roles, data.status),
        counselor_id: staff?.id ?? null,
      },
    });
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
    // short-circuit. Mirrors the read-side guard above.
    const roles = await rolesFor(this.prisma, userId, tenantId, rolesOverride);
    await assertOwnStudentScope(
      this.prisma,
      userId,
      application.student_id,
      roles,
      tenantId,
    );

    // Mass-assignment guard: parent/student-only callers may edit notes but NOT
    // the admissions decision `status` (only staff/counselors author it).
    return this.prisma.university_applications.update({
      where: { id },
      data: decisionUpdatePatch(roles, data),
    });
  }
}
