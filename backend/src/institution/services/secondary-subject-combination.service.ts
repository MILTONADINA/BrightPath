import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentOwned } from './institution-student-guard';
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
