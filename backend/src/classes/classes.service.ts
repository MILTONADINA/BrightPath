import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ClassesService {
  private readonly logger = new Logger(ClassesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.classesUncheckedCreateInput) {
    return this.prisma.$transaction(async (tx) => {
      const newClass = await tx.classes.create({
        data,
      });

      // Auto-create default section "Stream A"
      await tx.class_sections.create({
        data: {
          tenant_id: data.tenant_id,
          name: 'Stream A',
          code: data.code ? `${data.code}-A` : undefined,
          class_id: newClass.id,
          academic_year_id: data.academic_year_id,
          grade_level_id: data.grade_level_id,
          capacity: data.capacity,
          room_number: data.room_number,
        },
      });

      return newClass;
    });
  }

  async findAll(
    userId: string,
    query?: {
      academicYearId?: string;
      teacherId?: string;
    },
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new Error('Tenant not found');

    const { academicYearId, teacherId } = query || {};
    const where: Prisma.classesWhereInput = {
      tenant_id: user.tenant_id,
      is_active: true,
    };
    if (academicYearId) where.academic_year_id = academicYearId;
    if (teacherId) where.class_teacher_id = teacherId;

    return this.prisma.classes.findMany({
      where,
      include: {
        grade_levels: true,
        academic_years: true,
        staff: true, // Class Teacher
      },
    });
  }

  async getTimetable(classId: string) {
    return this.prisma.timetable_entries.findMany({
      where: { class_section_id: classId },
      include: {
        subjects: true,
      },
      orderBy: [{ day_of_week: 'asc' }, { start_time: 'asc' }],
    });
  }

  findOne(id: string) {
    return this.prisma.classes.findUnique({
      where: { id },
      include: {
        grade_levels: true,
        academic_years: true,
        staff: true,
        // _count: { select: { student_enrollments: true } }, // Relation missing in schema
      },
    });
  }

  update(id: string, data: Prisma.classesUncheckedUpdateInput) {
    return this.prisma.classes.update({
      where: { id },
      data,
    });
  }

  remove(id: string) {
    return this.prisma.classes.update({
      where: { id },
      data: { is_active: false },
    });
  }

  async findAllGradeLevels(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new Error('Tenant not found');

    return this.prisma.grade_levels.findMany({
      where: { tenant_id: user.tenant_id },
    });
  }

  async createGradeLevel(
    userId: string,
    data: Prisma.grade_levelsUncheckedCreateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new Error('Tenant not found');

    return this.prisma.grade_levels.create({
      data: { ...data, tenant_id: user.tenant_id },
    });
  }

  updateGradeLevel(id: string, data: Prisma.grade_levelsUncheckedUpdateInput) {
    return this.prisma.grade_levels.update({
      where: { id },
      data,
    });
  }

  removeGradeLevel(id: string) {
    return this.prisma.grade_levels.delete({
      where: { id },
    });
  }

  async getStudentCount(classId: string) {
    try {
      // Use raw query as student_enrollments table exists in DB but missing in Prisma Schema relations
      const result = await this.prisma.$queryRaw<{ count: bigint }[]>`
            SELECT COUNT(*)::int as count 
            FROM "student_enrollments" 
            WHERE "class_id" = ${classId}::uuid 
            AND "status" = 'active'
        `;
      // Handle BigInt serialization if needed, but casting to ::int in SQL solves return type
      return Number(result[0]?.count || 0);
    } catch (e) {
      // Fallback to 0 if table missing or error
      this.logger.error('Error counting students:', e);
      return 0;
    }
  }
}
