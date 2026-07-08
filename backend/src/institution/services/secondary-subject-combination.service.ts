import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
    // Cross-tenant FK guard: a client-supplied student_id must be the caller's
    // before the write (Prisma bypasses RLS; unique key is student_id+year).
    if (data.student_id) {
      await assertStudentOwned(this.prisma, targetStudentId, profile.tenant_id);
    }

    // Horizontal IDOR guard (@Roles includes STUDENT; assertStudentOwned checks
    // only tenant): a parent/student-only caller may register only their own /
    // their child's combination — staff short-circuit inside the helper.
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

    // The DB unique key is (student_id, academic_year_id) — NOT combination_id.
    // A different combination for the same year would miss the check above and
    // then P2002 → 500. Reject year-level dups (any status) with a clean 409.
    if (academicYearId) {
      const yearDup = await this.prisma.student_subject_combinations.findFirst({
        where: {
          tenant_id: profile.tenant_id,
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

    try {
      return await this.prisma.student_subject_combinations.create({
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

    // Horizontal IDOR guard: the lookup is tenant-only, so a parent/student-only
    // caller may withdraw only their own / their child's registration (else a
    // classmate's could be tampered); staff short-circuit inside the helper.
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
