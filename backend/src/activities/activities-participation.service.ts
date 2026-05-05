import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesParticipationService {
  constructor(private prisma: PrismaService) {}

  async enrollStudent(data: {
    studentId: string;
    activityId: string;
    role?: string;
    tenantId: string;
    academicYearId?: string;
  }) {
    const existing = await this.prisma.activity_participation.findFirst({
      where: {
        student_id: data.studentId,
        activity_id: data.activityId,
        status: 'active',
      },
    });

    if (existing) {
      throw new BadRequestException(
        'Student already enrolled in this activity',
      );
    }

    let academicYearId = data.academicYearId;
    if (!academicYearId) {
      const currentYear = await this.prisma.academic_years.findFirst({
        where: { tenant_id: data.tenantId, is_current: true },
        select: { id: true },
      });
      if (!currentYear) {
        throw new BadRequestException(
          'No current academic year found. Please specify academicYearId.',
        );
      }
      academicYearId = currentYear.id;
    }

    return this.prisma.activity_participation.create({
      data: {
        student_id: data.studentId,
        activity_id: data.activityId,
        academic_year_id: academicYearId,
        role: data.role || 'member',
        status: 'active',
        joined_date: new Date(),
        tenant_id: data.tenantId,
      },
    });
  }

  async unenrollStudent(participationId: string, tenantId: string) {
    const participation = await this.prisma.activity_participation.findFirst({
      where: { id: participationId, tenant_id: tenantId },
    });

    if (!participation)
      throw new NotFoundException('Participation record not found');

    return this.prisma.activity_participation.update({
      where: { id: participationId },
      data: { status: 'inactive', left_date: new Date() },
    });
  }

  async updateParticipation(
    id: string,
    tenantId: string,
    data: Prisma.activity_participationUncheckedUpdateInput,
  ) {
    const participation = await this.prisma.activity_participation.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!participation)
      throw new NotFoundException('Participation record not found');
    return this.prisma.activity_participation.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async findParticipation(
    tenantId: string,
    filters?: { activityId?: string; studentId?: string; status?: string },
  ) {
    const where: Prisma.activity_participationWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.activityId) where.activity_id = filters.activityId;
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;

    return this.prisma.activity_participation.findMany({
      where,
      include: { students: true, extra_curricular_activities: true },
      orderBy: { joined_date: 'desc' },
      take: 100,
    });
  }

  async getStudentActivities(studentId: string, tenantId: string) {
    const [participation, houseAssignment] = await Promise.all([
      this.prisma.activity_participation.findMany({
        where: { student_id: studentId, tenant_id: tenantId, status: 'active' },
        include: { extra_curricular_activities: true },
        take: 100,
      }),
      this.prisma.student_house_assignments.findFirst({
        where: { student_id: studentId, tenant_id: tenantId },
        include: { houses: true },
        orderBy: { created_at: 'desc' },
      }),
    ]);

    return {
      activities: participation.map((p) => ({
        ...p.extra_curricular_activities,
        role: p.role,
        joinedDate: p.joined_date,
      })),
      house: houseAssignment?.houses,
    };
  }
}
