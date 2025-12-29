import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ClassesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: Prisma.classesUncheckedCreateInput) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new NotFoundException('User or tenant not found');
    }

    return this.prisma.classes.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        organization_id: data.organization_id,
      },
    });
  }

  async findAll(userId: string, academicYearId?: string, teacherId?: string) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new NotFoundException('User or tenant not found');
    }

    const where: Prisma.classesWhereInput = {
      tenant_id: user.tenant_id,
    };
    if (academicYearId) where.academic_year_id = academicYearId;
    if (teacherId) where.class_teacher_id = teacherId;

    return this.prisma.classes.findMany({
      where,
      include: {
        grade_levels: true,
        academic_years: true,
        staff: true, // Class Teacher
        _count: {
          select: { student_enrollments: true },
        },
      },
    });
  }

  findOne(id: string) {
    return this.prisma.classes.findUnique({
      where: { id },
      include: {
        grade_levels: true,
        academic_years: true,
        staff: true,
      },
    });
  }

  update(id: string, data: Prisma.classesUncheckedUpdateInput) {
    return this.prisma.classes.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.classes.delete({ where: { id } });
  }
}
