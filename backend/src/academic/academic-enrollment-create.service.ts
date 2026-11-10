import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicCreateEnrollmentDto } from './dto/create-enrollment.dto';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { ACADEMIC_ENROLLMENT_WRITE_ROLES } from './academic-enrollment-policy.roles';
import { assertClassMembershipInstitutionModel } from './academic-institution-model.guard';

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
      select: { id: true, organization_id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    return student.organization_id;
  }

  // enrollment_history has no DB FK to classes and the Prisma role bypasses RLS,
  // so a class id must be proven to belong to the caller's tenant before it is
  // written. (classes has no deleted_at column.)
  private async assertClass(classId: string, tenantId: string) {
    const klass = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { id: true, capacity: true, organization_id: true },
    });
    if (!klass) {
      throw new NotFoundException('Class not found');
    }
    return klass;
  }

  async create(userId: string, dto: AcademicCreateEnrollmentDto) {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      ACADEMIC_ENROLLMENT_WRITE_ROLES,
    );
    const studentOrganizationId = await this.assertStudent(
      dto.student_id,
      tenantId,
    );
    const targetClass = await this.assertClass(dto.class_id, tenantId);
    if (targetClass.organization_id !== studentOrganizationId) {
      throw new BadRequestException(
        'Student and class must belong to the same school',
      );
    }
    assertScopeCoversOrganization(
      scope,
      targetClass.organization_id,
      'the enrollment school',
    );
    await assertClassMembershipInstitutionModel(
      this.prisma,
      tenantId,
      targetClass.organization_id,
    );
    if (dto.transfer_from_class_id) {
      const sourceClass = await this.assertClass(
        dto.transfer_from_class_id,
        tenantId,
      );
      if (sourceClass.organization_id !== studentOrganizationId) {
        throw new BadRequestException(
          'Transfer classes must belong to the student school',
        );
      }
    }
    const capacity = targetClass.capacity;
    const enrolledAt = dto.enrolled_at ? new Date(dto.enrolled_at) : new Date();

    // One class-scoped database lock serializes both the duplicate decision and
    // the last-seat count, including unlimited-capacity classes where SSI would
    // otherwise have no predicate read to conflict on.
    return withNaturalKeyLock(
      this.prisma,
      'class-enrollment',
      [tenantId, dto.class_id],
      async (tx) => {
        // CONC-042: a transfer closes the source placement in the same
        // transaction as the target create, so the student is never open in
        // both classes. Skipped for a same-class request so the target is not
        // closed by its own create.
        if (
          dto.transfer_from_class_id &&
          dto.transfer_from_class_id !== dto.class_id
        ) {
          await tx.enrollment_history.updateMany({
            where: {
              tenant_id: tenantId,
              student_id: dto.student_id,
              class_id: dto.transfer_from_class_id,
              exited_at: null,
              deleted_at: null,
            },
            data: { exited_at: enrolledAt, updated_at: new Date() },
          });
        }
        const existing = await tx.enrollment_history.findFirst({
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
    );
  }
}
