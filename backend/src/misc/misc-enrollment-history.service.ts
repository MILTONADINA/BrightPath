import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { openOnClass } from './enrollment-history-idempotency.helper';
import {
  ExitEnrollmentDto,
  RepeatEnrollmentDto,
  TransferEnrollmentDto,
} from './dto/misc-enrollment.dto';

/**
 * Class-placement history (enrollment_history) — distinct from
 * student_enrollments (course/section). Tenant resolved from caller's profile.
 */
@Injectable()
export class MiscEnrollmentHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  private async assertStudent(studentId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
  }

  // The class FKs (from_class_id/to_class_id/class_id) are client-supplied and
  // enrollment_history has no DB FK to classes, while the Prisma DB role
  // bypasses RLS — so without this check a caller could write a placement row
  // pointing at another tenant's class. (classes has no deleted_at column.)
  private async assertClass(classId: string, tenantId: string) {
    const klass = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!klass) {
      throw new NotFoundException('Class not found');
    }
  }

  async transfer(userId: string, dto: TransferEnrollmentDto) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertStudent(dto.student_id, tenantId);
    await this.assertClass(dto.from_class_id, tenantId);
    await this.assertClass(dto.to_class_id, tenantId);
    const now = dto.transfer_date ? new Date(dto.transfer_date) : new Date();

    return this.prisma.$transaction(async (tx) => {
      // Close the open placement on the old class.
      await tx.enrollment_history.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.from_class_id,
          exited_at: null,
          deleted_at: null,
        },
        data: {
          exited_at: now,
          is_transfer: true,
          exit_reason: dto.exit_reason,
          updated_at: new Date(),
        },
      });
      // R77-03 idempotency: a double-click closes the source then would open a
      // 2nd placement on the target. Short-circuit to an existing open one.
      const dup = await openOnClass(
        tx,
        tenantId,
        dto.student_id,
        dto.to_class_id,
      );
      if (dup) return dup;
      // Open a new placement on the target class.
      return tx.enrollment_history.create({
        data: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.to_class_id,
          enrolled_at: now,
          is_transfer: true,
          transfer_from_class_id: dto.from_class_id,
        },
      });
    });
  }

  async repeat(userId: string, dto: RepeatEnrollmentDto) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertStudent(dto.student_id, tenantId);
    await this.assertClass(dto.class_id, tenantId);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // R77-03 idempotency: target == source here, so check for an existing open
      // repeat row BEFORE the updateMany closes it (a 2nd repeat is a no-op).
      const dup = await openOnClass(
        tx,
        tenantId,
        dto.student_id,
        dto.class_id,
        true,
      );
      if (dup) return dup;
      await tx.enrollment_history.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.class_id,
          exited_at: null,
          deleted_at: null,
        },
        data: { exited_at: now, exit_reason: dto.exit_reason, updated_at: now },
      });
      return tx.enrollment_history.create({
        data: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.class_id,
          enrolled_at: now,
          is_repeat: true,
        },
      });
    });
  }

  async exit(userId: string, dto: ExitEnrollmentDto) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertStudent(dto.student_id, tenantId);
    const exitedAt = dto.exit_date ? new Date(dto.exit_date) : new Date();

    const result = await this.prisma.enrollment_history.updateMany({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        class_id: dto.class_id,
        exited_at: null,
        deleted_at: null,
      },
      data: {
        exited_at: exitedAt,
        exit_reason: dto.exit_reason,
        updated_at: new Date(),
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('No open enrollment found for this student');
    }
    return { success: true, exited: result.count };
  }

  async historyForStudent(userId: string, studentId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.enrollment_history.findMany({
      where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
      orderBy: { enrolled_at: 'desc' },
      take: 100,
    });
  }

  async historyForClass(userId: string, classId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.enrollment_history.findMany({
      where: { tenant_id: tenantId, class_id: classId, deleted_at: null },
      orderBy: { enrolled_at: 'desc' },
      take: 100,
    });
  }

  async currentForStudent(userId: string, studentId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.enrollment_history.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        exited_at: null,
        deleted_at: null,
      },
      orderBy: { enrolled_at: 'desc' },
    });
  }
}
