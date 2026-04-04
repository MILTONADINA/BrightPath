import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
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
      page?: number;
      limit?: number;
    },
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 25;
    const { academicYearId, teacherId } = query || {};
    const where: Prisma.classesWhereInput = {
      tenant_id: user.tenant_id,
      is_active: true,
    };
    if (academicYearId) where.academic_year_id = academicYearId;
    if (teacherId) where.class_teacher_id = teacherId;

    const [data, total] = await Promise.all([
      this.prisma.classes.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          grade_levels: true,
          academic_years: true,
          staff: true, // Class Teacher
        },
      }),
      this.prisma.classes.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    };
  }

  async getTimetable(classId: string, tenantId: string) {
    return this.prisma.timetable_entries.findMany({
      where: { class_section_id: classId, tenant_id: tenantId },
      take: 100,
      include: {
        subjects: true,
      },
      orderBy: [{ day_of_week: 'asc' }, { start_time: 'asc' }],
    });
  }

  findOne(id: string, tenantId: string) {
    return this.prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        grade_levels: true,
        academic_years: true,
        staff: true,
        // _count: { select: { student_enrollments: true } }, // Relation missing in schema
      },
    });
  }

  async update(id: string, tenantId: string, data: Prisma.classesUncheckedUpdateInput) {
    // Verify record belongs to tenant before updating
    const existing = await this.prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Class not found');
    }
    return this.prisma.classes.update({
      where: { id },
      data,
    });
  }

  async remove(id: string, tenantId: string) {
    // Verify record belongs to tenant before soft-deleting
    const existing = await this.prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Class not found');
    }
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
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.grade_levels.findMany({
      where: { tenant_id: user.tenant_id },
      take: 100,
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
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.grade_levels.create({
      data: { ...data, tenant_id: user.tenant_id },
    });
  }

  async updateGradeLevel(id: string, tenantId: string, data: Prisma.grade_levelsUncheckedUpdateInput) {
    // Verify record belongs to tenant before updating
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Grade level not found');
    }
    return this.prisma.grade_levels.update({
      where: { id },
      data,
    });
  }

  async removeGradeLevel(id: string, tenantId: string) {
    // Verify record belongs to tenant before deleting
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Grade level not found');
    }
    return this.prisma.grade_levels.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getStudentCount(classId: string, tenantId: string) {
    try {
      // Use raw query as student_enrollments table exists in DB but missing in Prisma Schema relations
      const result = await this.prisma.$queryRaw<{ count: bigint }[]>`
            SELECT COUNT(*)::int as count
            FROM "student_enrollments"
            WHERE "class_id" = ${classId}::uuid
            AND "tenant_id" = ${tenantId}::uuid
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
