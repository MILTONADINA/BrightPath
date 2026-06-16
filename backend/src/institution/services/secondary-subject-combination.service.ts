import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentOwned } from './institution-student-guard';
import {
  resolveRestrictedRoles,
  assertOwnStudentScope,
} from './secondary-university-idor-guard';
import {
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from '../dto/institution.dto';

@Injectable()
export class SecondarySubjectCombinationService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentSubjectRegistrations(userId: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const targetStudentId = studentId ?? userId;

    return this.prisma.student_subject_combinations.findMany({
      where: { tenant_id: profile.tenant_id, student_id: targetStudentId },
      include: { subject_combinations: true, academic_years: true },
      orderBy: { enrolled_date: 'desc' },
      take: 100,
    });
  }

  async registerSubjectCombination(
    userId: string,
    data: RegisterSubjectCombinationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const targetStudentId = data.student_id ?? userId;
    // Cross-tenant FK guard: when a client supplies student_id, confirm it is the
    // caller's before the upsert. The unique key (student_id, combination_id) is
    // global + Prisma bypasses RLS, so an unguarded foreign id could resurrect or
    // clobber another tenant's combination registration row.
    if (data.student_id) {
      await assertStudentOwned(this.prisma, targetStudentId, profile.tenant_id);
    }

    // Horizontal IDOR guard: @Roles includes STUDENT, and assertStudentOwned only
    // checks tenant membership (not caller ownership). Without this a STUDENT/PARENT
    // could POST a peer's student_id and create an 'active' subject-combination
    // registration in that peer's name. A parent/student-only caller may register
    // only their own / their child's combination; staff short-circuit inside the
    // helper. Mirrors secondary-university.service.ts updateUniversityApplication.
    const roles = await resolveRestrictedRoles(
      this.prisma,
      userId,
      profile.tenant_id,
    );
    await assertOwnStudentScope(
      this.prisma,
      userId,
      targetStudentId,
      roles,
      profile.tenant_id,
    );

    let academicYearId = data.academic_year_id;
    if (!academicYearId) {
      const activeYear = await this.prisma.academic_years.findFirst({
        where: { tenant_id: profile.tenant_id, is_current: true },
      });
      academicYearId = activeYear?.id;
    }

    const existing = await this.prisma.student_subject_combinations.findFirst({
      where: {
        tenant_id: profile.tenant_id,
        student_id: targetStudentId,
        combination_id: data.combination_id,
        status: 'active',
      },
    });

    if (existing) {
      throw new ConflictException(
        'Student is already registered for this combination',
      );
    }

    // Cross-tenant FK guard (client-FK-on-write): combination_id is a REQUIRED
    // not-null FK and academic_year_id an optional FK. Prisma bypasses RLS, so a
    // foreign-tenant id supplied in the body would otherwise be written raw,
    // stamping a tenant_id=A row that references tenant-B rows.
    const combination = await this.prisma.subject_combinations.findFirst({
      where: { id: data.combination_id, tenant_id: profile.tenant_id },
      select: { id: true },
    });
    if (!combination) {
      throw new NotFoundException('Subject combination not found');
    }
    if (academicYearId) {
      const academicYear = await this.prisma.academic_years.findFirst({
        where: { id: academicYearId, tenant_id: profile.tenant_id },
        select: { id: true },
      });
      if (!academicYear) {
        throw new NotFoundException('Academic year not found');
      }
    }

    return this.prisma.student_subject_combinations.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: targetStudentId,
        combination_id: data.combination_id,
        academic_year_id: academicYearId,
        enrolled_date: new Date(),
        status: 'active',
      },
      include: { subject_combinations: true },
    });
  }

  async withdrawSubjectCombination(
    userId: string,
    data: WithdrawSubjectCombinationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const registration =
      await this.prisma.student_subject_combinations.findFirst({
        where: { id: data.registration_id, tenant_id: profile.tenant_id },
      });

    if (!registration) throw new NotFoundException('Registration not found');

    // Horizontal IDOR guard: @Roles includes STUDENT and the lookup is tenant-only,
    // so a STUDENT/PARENT could enumerate any in-tenant registration_id and withdraw
    // a classmate's registration (academic-record tampering). A parent/student-only
    // caller may withdraw only their own / their child's registration; staff
    // short-circuit. Mirrors secondary-university.service.ts updateUniversityApplication.
    const roles = await resolveRestrictedRoles(
      this.prisma,
      userId,
      profile.tenant_id,
    );
    await assertOwnStudentScope(
      this.prisma,
      userId,
      registration.student_id,
      roles,
      profile.tenant_id,
    );

    return this.prisma.student_subject_combinations.update({
      where: { id: data.registration_id },
      data: {
        status: 'withdrawn',
        change_reason: data.reason ?? 'Withdrawn by user',
        updated_at: new Date(),
      },
    });
  }
}
