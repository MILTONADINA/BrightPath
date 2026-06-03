import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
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
