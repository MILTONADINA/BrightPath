import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { findActiveYearEnrollment } from './enrollment-active-year-guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentRelationScope } from '../common/student-relation-scope.helper';

@Injectable()
export class EnrollmentsQueryService {
  constructor(private prisma: PrismaService) {}

  async verifyEnrollmentOwnership(id: string, tenantId: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { deleted_at: null, id, tenant_id: tenantId },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return enrollment;
  }

  async findOne(tenantId: string, id: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { deleted_at: null, id, tenant_id: tenantId },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return enrollment;
  }

  async getClassStats(tenantId: string, classSectionId: string) {
    const [total, active, pending, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          status: { in: ENROLLED_STATUSES },
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          status: 'pending',
          tenant_id: tenantId,
        },
      }),
      this.prisma.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: classSectionId,
          status: 'withdrawn',
          tenant_id: tenantId,
        },
      }),
    ]);
    const classSection = await this.prisma.class_sections.findFirst({
      where: { id: classSectionId, tenant_id: tenantId },
      select: { capacity: true },
    });
    return {
      total,
      active,
      pending,
      withdrawn,
      capacity: classSection?.capacity,
    };
  }

  async getActiveCount(tenantId: string, classSectionId: string) {
    return this.prisma.student_enrollments.count({
      where: {
        deleted_at: null,
        class_section_id: classSectionId,
        status: { in: ENROLLED_STATUSES },
        tenant_id: tenantId,
      },
    });
  }

  /** INV-TENANCY-013: totals cover only the caller's schools. */
  async getStats(
    tenantId: string,
    scope: ActorOrganizationScope,
    academicYearId?: string,
  ) {
    const where: Prisma.student_enrollmentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...studentRelationScope(tenantId, scope),
    };
    if (academicYearId) where.academic_year_id = academicYearId;
    const whereEnrolled = { ...where, status: { in: ENROLLED_STATUSES } };
    const whereWithdrawn = { ...where, status: 'withdrawn' };
    const [total, active, withdrawn] = await Promise.all([
      this.prisma.student_enrollments.count({ where }),
      this.prisma.student_enrollments.count({ where: whereEnrolled }),
      this.prisma.student_enrollments.count({ where: whereWithdrawn }),
    ]);
    return { total, active, withdrawn };
  }

  async checkExisting(
    tenantId: string,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    // Default to BOTH currently-enrolled statuses — prod still holds legacy
    // 'active' rows (see enrollment-status.ts), so an idempotency/duplicate
    // guard keyed on 'enrolled' alone would miss them and let a double-enroll
    // slip through (or 500 on the unique constraint).
    status: string | string[] = ENROLLED_STATUSES,
  ) {
    return this.prisma.student_enrollments.findFirst({
      where: {
        deleted_at: null,
        student_id: studentId,
        class_section_id: classSectionId,
        academic_year_id: academicYearId,
        status: Array.isArray(status) ? { in: status } : status,
        tenant_id: tenantId,
      },
    });
  }

  /**
   * Duplicate guard for the SINGLE-CREATE path.
   *
   * `checkExisting` above is section-scoped, which is right for the transfer
   * workflow (it looks up the transfer TARGET) but wrong as a create guard.
   * The authoritative active natural key is (student_id, academic_year_id)
   * with NO section — see enrollment-active-year-guard.ts for why neither DB
   * constraint enforces it. ONE findFirst on that key, so the row the caller
   * would duplicate is found in a single read:
   *   - same section  -> return it, preserving the existing idempotent
   *     retry / double-click / offline-replay semantics unchanged;
   *   - other section -> 409. Moving a student between sections is the
   *     explicit transfer workflow, not a second create.
   *
   * The key lives in that shared guard because create is not its only writer:
   * the promotion writer reads the same key in batch form
   * (listStudentsActiveInYear). One definition is the point — the half-fix
   * this replaced closed create while promotion still guarded on (student,
   * TARGET SECTION, year) and minted a second live row for a student already
   * active elsewhere in the target year.
   *
   * This closes the sequential case. Two SIMULTANEOUS different-section
   * creates can still both pass, because the partial unique index that would
   * serialize them is section-scoped in the live schema; widening it is a
   * migration, and until it is applied this guard must not be assumed atomic.
   */
  async checkExistingForCreate(
    tenantId: string,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    status: string | string[] = ENROLLED_STATUSES,
  ) {
    const active = await findActiveYearEnrollment(
      this.prisma,
      tenantId,
      studentId,
      academicYearId,
      status,
    );
    if (!active) return null;
    if (active.class_section_id === classSectionId) return active;
    throw new ConflictException(
      'Student already has an active enrollment for this academic year',
    );
  }
}
