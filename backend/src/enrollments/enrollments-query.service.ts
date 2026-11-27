import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { findActiveYearEnrollment } from './enrollment-active-year-guard';
import { studentReadRelation } from '../common/student-relation-scope.helper';
import {
  studentListScopeWhere,
  type StudentListReader,
} from '../common/student-list-scope.helper';
import { enrollmentTotals } from './enrollment-totals.helper';
import {
  activeEnrollmentCount,
  classEnrollmentStats,
} from './enrollment-class-counts.helper';
import { existingEnrollmentWhere } from './enrollment-existing-where.helper';
import {
  CLASS_SECTION_REF_SELECT,
  STUDENT_REF_SELECT,
} from './enrollments-list-selects';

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

  async findOne(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    id: string,
  ) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: {
        deleted_at: null,
        id,
        tenant_id: tenantId,
        ...studentReadRelation(tenantId, readScope),
      },
      include: {
        students: { select: STUDENT_REF_SELECT },
        class_sections: { select: CLASS_SECTION_REF_SELECT },
      },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return enrollment;
  }

  getClassStats(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    classSectionId: string,
  ) {
    return classEnrollmentStats(
      this.prisma,
      tenantId,
      readScope,
      classSectionId,
    );
  }

  getActiveCount(
    tenantId: string,
    readScope: Prisma.studentsWhereInput,
    classSectionId: string,
  ) {
    return activeEnrollmentCount(
      this.prisma,
      tenantId,
      readScope,
      classSectionId,
    );
  }

  /** INV-TENANCY-013: totals cover only the caller's schools. */
  async getStats(
    tenantId: string,
    reader: StudentListReader,
    academicYearId?: string,
  ) {
    const readScope = await studentListScopeWhere(
      this.prisma,
      tenantId,
      reader,
    );
    return enrollmentTotals(this.prisma, tenantId, readScope, academicYearId);
  }

  /**
   * Tenant-scoped natural-key lookup for the WRITE paths (transfer target,
   * create race recovery). The read route must use `checkExistingInScope`.
   * Default status is BOTH enrolled spellings: prod still holds legacy
   * 'active' rows, and a guard keyed on 'enrolled' alone would miss them.
   */
  checkExisting(
    tenantId: string,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    status: string | string[] = ENROLLED_STATUSES,
  ) {
    return this.prisma.student_enrollments.findFirst({
      where: existingEnrollmentWhere(
        tenantId,
        studentId,
        classSectionId,
        academicYearId,
        status,
        null,
      ),
    });
  }

  /**
   * INV-TENANCY-013: the READ route's lookup. Tenant, school and (for a
   * teacher) the teaching relationship are all in the one query.
   */
  async checkExistingInScope(
    tenantId: string,
    reader: StudentListReader,
    studentId: string,
    classSectionId: string,
    academicYearId: string,
    status: string | string[] = ENROLLED_STATUSES,
  ) {
    const readScope = await studentListScopeWhere(
      this.prisma,
      tenantId,
      reader,
    );
    return this.prisma.student_enrollments.findFirst({
      where: existingEnrollmentWhere(
        tenantId,
        studentId,
        classSectionId,
        academicYearId,
        status,
        readScope,
      ),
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
