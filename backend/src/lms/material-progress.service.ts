import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { TrackMaterialProgressDto } from './dto/material-progress.dto';
import { studentAccessibleMaterialWhere } from './lms-material-access.helper';

/**
 * MaterialProgressService — per-student learning progress against a course
 * material. Tenant is resolved from the JWT; the student is the caller (their
 * `students` row, resolved by profile_id), never trusted from the body.
 */
@Injectable()
export class MaterialProgressService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant + student row from their user id. */
  private async resolveTenantAndStudent(
    userId: string,
  ): Promise<{ tenantId: string; studentId: string }> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    const student = await this.prisma.students.findFirst({
      where: {
        profile_id: userId,
        tenant_id: profile.tenant_id,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student record not found for this user');
    }
    return { tenantId: profile.tenant_id, studentId: student.id };
  }

  /**
   * Upsert this student's progress for a material. Marks completed when the
   * reported percent reaches 100 (unless explicitly provided) and accumulates
   * time spent across accesses.
   */
  async track(
    materialId: string,
    dto: TrackMaterialProgressDto,
    userId: string,
  ) {
    const { tenantId, studentId } = await this.resolveTenantAndStudent(userId);

    const materialWhere = await studentAccessibleMaterialWhere(
      this.prisma,
      tenantId,
      studentId,
      materialId,
    );
    const material = materialWhere
      ? await this.prisma.course_materials.findFirst({
          where: materialWhere,
          select: { id: true },
        })
      : null;
    if (!material) {
      throw new NotFoundException('Course material not found');
    }

    const completed = dto.completed ?? dto.progress >= 100;
    const timeSpent = dto.time_spent_seconds ?? 0;
    const now = new Date();
    const progressPercent = new Prisma.Decimal(dto.progress);

    return this.prisma.material_progress.upsert({
      where: {
        material_id_student_id: {
          material_id: materialId,
          student_id: studentId,
        },
      },
      create: {
        tenant_id: tenantId,
        material_id: materialId,
        student_id: studentId,
        progress_percent: progressPercent,
        completed,
        time_spent_seconds: timeSpent,
        last_accessed_at: now,
      },
      update: {
        progress_percent: progressPercent,
        completed,
        ...(timeSpent > 0
          ? { time_spent_seconds: { increment: timeSpent } }
          : {}),
        last_accessed_at: now,
        updated_at: now,
      },
    });
  }
}
