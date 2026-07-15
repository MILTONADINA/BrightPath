import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { assertClassFksInTenant, ClassFkInput } from './class-fk-guard';
import { CLASS_WITH_TEACHER_INCLUDE } from './class-teacher-select';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { softDeleteClassCascade } from './class-soft-delete.helper';

@Injectable()
export class ClassesService {
  private readonly logger = new Logger(ClassesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gradeLevelsService: ClassesGradeLevelsService,
  ) {}

  async create(data: Prisma.classesUncheckedCreateInput) {
    // R18-01: every client FK must live in the caller's tenant (Prisma bypasses RLS).
    await assertClassFksInTenant(this.prisma, data.tenant_id, data);
    return this.prisma.$transaction(async (tx) => {
      const newClass = await tx.classes.create({ data });
      await tx.class_sections.create({
        data: {
          tenant_id: data.tenant_id,
          // Namespace per class — a constant collided on the section unique key.
          name: `${newClass.name} - Stream A`,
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
        orderBy: [{ name: 'asc' }, { id: 'asc' }], // stable: unique id tiebreaker
        include: CLASS_WITH_TEACHER_INCLUDE, // PII-clamped class teacher
      }),
      this.prisma.classes.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  /** List the tenant's active class sections for dropdowns. */
  async findAllSections(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');
    return this.prisma.class_sections.findMany({
      where: { tenant_id: user.tenant_id, is_active: true },
      select: { id: true, name: true },
      take: 100,
      orderBy: { name: 'asc' },
    });
  }

  async getTimetable(classId: string, tenantId: string) {
    return this.prisma.timetable_entries.findMany({
      where: { class_section_id: classId, tenant_id: tenantId },
      take: 100,
      include: { subjects: true },
      orderBy: [{ day_of_week: 'asc' }, { start_time: 'asc' }],
    });
  }

  findOne(id: string, tenantId: string) {
    return this.prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
      include: CLASS_WITH_TEACHER_INCLUDE, // PII-clamped class teacher
    });
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.classesUncheckedUpdateInput,
  ) {
    const existing = await this.prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Class not found');
    await assertClassFksInTenant(this.prisma, tenantId, data as ClassFkInput); // R18-01
    return this.prisma.classes.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    const existing = await this.prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Class not found');
    // Cascade to class_sections so the "deleted" class doesn't stay live via an
    // orphaned active section (reads filter class_sections.is_active).
    return softDeleteClassCascade(this.prisma, id, tenantId);
  }

  /**
   * List the subjects taught in a class section (join via class_subjects).
   * `classId` is the class_sections id used throughout this codebase.
   */
  async getSubjects(classId: string, tenantId: string) {
    return this.prisma.class_subjects.findMany({
      where: { class_section_id: classId, tenant_id: tenantId },
      take: 100,
      include: {
        subjects: {
          select: { id: true, name: true, code: true, category: true },
        },
        users: { select: { id: true, first_name: true, last_name: true } },
      },
      orderBy: { created_at: 'asc' },
    });
  }

  async getStudentCount(classId: string, tenantId: string) {
    try {
      // `classId` is the class_sections id; enrollments key on class_section_id.
      return await this.prisma.student_enrollments.count({
        where: {
          class_section_id: classId,
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: ENROLLED_STATUSES },
        },
      });
    } catch (e) {
      this.logger.error('Error counting students:', e);
      throw e; // never mask a transient DB error as an empty (0-student) class
    }
  }

  // ── Delegated to ClassesGradeLevelsService ──
  findAllGradeLevels(userId: string) {
    return this.gradeLevelsService.findAllGradeLevels(userId);
  }

  createGradeLevel(
    userId: string,
    data: Prisma.grade_levelsUncheckedCreateInput,
  ) {
    return this.gradeLevelsService.createGradeLevel(userId, data);
  }

  updateGradeLevel(
    id: string,
    tenantId: string,
    data: Prisma.grade_levelsUncheckedUpdateInput,
  ) {
    return this.gradeLevelsService.updateGradeLevel(id, tenantId, data);
  }

  removeGradeLevel(id: string, tenantId: string) {
    return this.gradeLevelsService.removeGradeLevel(id, tenantId);
  }
}
