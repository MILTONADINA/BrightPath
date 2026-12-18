import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { assertStudentOwned } from './institution-student-guard';
import {
  requireCallerStudentId,
  resolveCallerStudentId,
} from './primary-student-resolve.helper';
import { APP_ROLES } from '../../auth/app-roles';
import { assertStudentReachableByActor as assertReachable } from './student-school-access.helper';
import {
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from '../dto/institution.dto';

/** SEC-F8-SIB: staff rows that reach a learner's registrations (ADR-006). */
const STAFF = [APP_ROLES.ADMIN, APP_ROLES.TEACHER] as const;

@Injectable()
export class SecondarySubjectCombinationService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    return profile.tenant_id;
  }

  async getStudentSubjectRegistrations(
    userId: string,
    studentId?: string,
    roles?: string[],
  ) {
    const tenantId = await this.requireTenantId(userId);
    // SEC-F8-SIB: a named learner must be the caller's own/child, or in the
    // school of a staff row; ParentChildGuard waves every staff role through.
    if (studentId) {
      await assertReachable(this.prisma, tenantId, userId, studentId, STAFF, roles); // prettier-ignore
    }
    const targetStudentId =
      studentId ??
      (await resolveCallerStudentId(this.prisma, userId, tenantId));
    if (!targetStudentId) return [];

    return this.prisma.student_subject_combinations.findMany({
      where: { tenant_id: tenantId, student_id: targetStudentId },
      include: { subject_combinations: true, academic_years: true },
      orderBy: { enrolled_date: 'desc' },
      take: 100,
    });
  }

  async registerSubjectCombination(
    userId: string,
    data: RegisterSubjectCombinationDto,
    rolesOverride?: string[],
  ) {
    const tenantId = await this.requireTenantId(userId);

    const targetStudentId =
      data.student_id ??
      (await requireCallerStudentId(this.prisma, userId, tenantId));
    if (data.student_id) {
      await assertStudentOwned(this.prisma, targetStudentId, tenantId);
    }

    await assertReachable(this.prisma, tenantId, userId, targetStudentId, STAFF, rolesOverride); // prettier-ignore

    let academicYearId = data.academic_year_id;
    if (!academicYearId) {
      const activeYear = await this.prisma.academic_years.findFirst({
        where: { tenant_id: tenantId, is_current: true },
      });
      academicYearId = activeYear?.id;
    }

    const existing = await this.prisma.student_subject_combinations.findFirst({
      where: {
        tenant_id: tenantId,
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

    // The DB unique key is (student_id, academic_year_id) — NOT combination_id.
    // A different combination for the same year would miss the check above and
    // then P2002 → 500. Reject year-level dups (any status) with a clean 409.
    if (academicYearId) {
      const yearDup = await this.prisma.student_subject_combinations.findFirst({
        where: {
          tenant_id: tenantId,
          student_id: targetStudentId,
          academic_year_id: academicYearId,
        },
        select: { id: true },
      });
      if (yearDup) {
        throw new ConflictException(
          'Student already has a subject combination for this academic year; withdraw it first',
        );
      }
    }

    // Cross-tenant FK guard: combination_id/academic_year_id are client FKs and
    // Prisma bypasses RLS — validate they belong to the caller's tenant.
    const combination = await this.prisma.subject_combinations.findFirst({
      where: { id: data.combination_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!combination) {
      throw new NotFoundException('Subject combination not found');
    }
    if (academicYearId) {
      const academicYear = await this.prisma.academic_years.findFirst({
        where: { id: academicYearId, tenant_id: tenantId },
        select: { id: true },
      });
      if (!academicYear) {
        throw new NotFoundException('Academic year not found');
      }
    }

    // @db.Date: store the tenant-local calendar date at UTC midnight.
    const enrolledDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    try {
      return await this.prisma.student_subject_combinations.create({
        data: {
          tenant_id: tenantId,
          student_id: targetStudentId,
          combination_id: data.combination_id,
          academic_year_id: academicYearId,
          enrolled_date: enrolledDate,
          status: 'active',
        },
        include: { subject_combinations: true },
      });
    } catch (e) {
      // Race / null-year edge still hitting @@unique([student_id,
      // academic_year_id]) → 409 instead of a raw P2002 500.
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          'Student already has a subject combination for this academic year',
        );
      }
      throw e;
    }
  }

  async withdrawSubjectCombination(
    userId: string,
    data: WithdrawSubjectCombinationDto,
    rolesOverride?: string[],
  ) {
    const tenantId = await this.requireTenantId(userId);

    const registration =
      await this.prisma.student_subject_combinations.findFirst({
        where: { id: data.registration_id, tenant_id: tenantId },
      });

    if (!registration) throw new NotFoundException('Registration not found');

    // Horizontal IDOR guard: the lookup is tenant-only, so a parent/student-only
    // caller may withdraw only their own / their child's registration, and a
    // staff caller only one in its own school (SEC-F8-SIB, ADR-006).
    await assertReachable(this.prisma, tenantId, userId, registration.student_id, STAFF, rolesOverride); // prettier-ignore

    return this.prisma.student_subject_combinations.update({
      where: { id: registration.id, tenant_id: tenantId },
      data: {
        status: 'withdrawn',
        change_reason: data.reason ?? 'Withdrawn by user',
        updated_at: new Date(),
      },
    });
  }
}
