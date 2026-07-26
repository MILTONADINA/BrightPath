import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicCreateEnrollmentDto } from './dto/create-enrollment.dto';

/**
 * Creates an initial class-placement row (enrollment_history) — the bare
 * POST /academic/enrollment used by the portal's createEnrollment(). Sibling of
 * MiscEnrollmentHistoryService (transfer/repeat/exit); kept separate so neither
 * controller/service exceeds its line cap. Tenant is resolved from the caller's
 * profile and every client-supplied FK is re-asserted against it.
 */
@Injectable()
export class AcademicEnrollmentCreateService {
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

  // enrollment_history has no DB FK to classes and the Prisma role bypasses RLS,
  // so a class id must be proven to belong to the caller's tenant before it is
  // written. (classes has no deleted_at column.)
  private async assertClass(classId: string, tenantId: string) {
    const klass = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { id: true, capacity: true },
    });
    if (!klass) {
      throw new NotFoundException('Class not found');
    }
    return klass.capacity;
  }

  async create(userId: string, dto: AcademicCreateEnrollmentDto) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertStudent(dto.student_id, tenantId);
    const capacity = await this.assertClass(dto.class_id, tenantId);
    if (dto.transfer_from_class_id) {
      await this.assertClass(dto.transfer_from_class_id, tenantId);
    }
    const enrolledAt = dto.enrolled_at ? new Date(dto.enrolled_at) : new Date();

    // Idempotency: a double-submit must not open a second live placement on the
    // same class. Reuse the existing open row if one is already there.
    const existing = await this.prisma.enrollment_history.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        class_id: dto.class_id,
        exited_at: null,
        deleted_at: null,
      },
      orderBy: { enrolled_at: 'desc' },
    });
    if (existing) return existing;

    // Capacity: classes.capacity (Int? @default(40)) caps the roster; the tenant
    // + idempotency guards never bound it. Recount OPEN placements (exited_at
    // null, non-deleted) and block when full, INSIDE a Serializable tx so two
    // concurrent last-seat submits cannot both read count<capacity and
    // over-fill (mirrors boarding-allocations.allocateBed). null = unlimited.
    return this.prisma.$transaction(
      async (tx) => {
        if (capacity != null) {
          const open = await tx.enrollment_history.count({
            where: {
              tenant_id: tenantId,
              class_id: dto.class_id,
              exited_at: null,
              deleted_at: null,
            },
          });
          if (open >= capacity) {
            throw new BadRequestException('Class is at full capacity');
          }
        }
        return tx.enrollment_history.create({
          data: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            class_id: dto.class_id,
            enrolled_at: enrolledAt,
            is_repeat: dto.is_repeat ?? false,
            is_transfer: dto.is_transfer ?? false,
            transfer_from_class_id: dto.transfer_from_class_id ?? null,
            house: dto.house ?? null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
