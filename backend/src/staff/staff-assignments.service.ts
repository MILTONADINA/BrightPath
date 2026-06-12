import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class StaffAssignmentsService {
  constructor(private prisma: PrismaService) {}

  async assignSubject(data: {
    staffId: string;
    subjectId: string;
    classId: string;
    academicYearId: string;
    isClassTeacher?: boolean;
    tenantId: string;
  }) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: data.staffId, tenant_id: data.tenantId },
      select: { user_id: true },
    });

    if (!staff) {
      throw new NotFoundException('Staff not found');
    }

    return this.prisma.subject_assignments.create({
      data: {
        teacher_user_id: staff.user_id,
        subject_id: data.subjectId,
        class_id: data.classId,
        academic_year_id: data.academicYearId,
        tenant_id: data.tenantId,
      },
    });
  }

  async removeSubjectAssignment(assignmentId: string, tenantId: string) {
    const existing = await this.prisma.subject_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
    });
    if (!existing) {
      throw new BadRequestException('Subject assignment not found');
    }
    return this.prisma.subject_assignments.deleteMany({
      where: { id: assignmentId, tenant_id: tenantId },
    });
  }

  async getAssignments(
    staffId: string,
    tenantId: string,
    academicYearId?: string,
  ) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId },
      select: { user_id: true },
    });

    if (!staff) {
      return [];
    }

    const where: Prisma.subject_assignmentsWhereInput = {
      teacher_user_id: staff.user_id,
      tenant_id: tenantId,
    };
    if (academicYearId) where.academic_year_id = academicYearId;

    return this.prisma.subject_assignments.findMany({
      where,
      include: {
        subjects: true,
        classes: true,
      },
      take: 100,
    });
  }
}
