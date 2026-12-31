import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { assertSectionHasCapacity } from '../enrollments/enrollment-capacity-guard';
import {
  assertYearNotHeld,
  closeUnheldEnrollments,
} from '../enrollments/enrollment-held-year.helper';
import { ImportStudentRecordDto } from './dto/import-student-record.dto';
import {
  ENROLLED_STATUSES,
  ENROLLMENT_STATUS_ENROLLED,
} from './enrollment-status';
import { normalizeAdmissionNumber } from './student-admission-number.helper';
import { runStudentSerializableTransaction } from './student-transaction.helper';
import { StudentsMutationsService } from './students-mutations.service';
import { buildLegacyStudentCreateDto } from './legacy-student-import.helper';
import { resolveLegacyImportProfile } from './legacy-student-import-scope.helper';
import { lockLiveStudentForAssignment } from './live-student-assignment.helper';
import { resolveSchoolScopedClassPlacement } from './student-school-placement.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * Students Enroll-Ops Service
 *
 * Backs the legacy CSV-import flow: create a student row from an already-created
 * profile, and (re)assign a student to a class section. tenant_id and
 * organization_id are always derived from the caller's JWT, never the body.
 */
@Injectable()
export class StudentsEnrollOpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mutations: StudentsMutationsService,
  ) {}

  private async resolveContext(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: profile.tenant_id },
      select: { id: true },
    });
    if (!org) {
      throw new BadRequestException('Organization could not be resolved');
    }
    return { tenantId: profile.tenant_id, organizationId: org.id };
  }

  /**
   * Create a student row from an imported record that references an existing
   * profile. The student's name is taken from the linked profile (tenant-scoped
   * lookup) so identity stays consistent with the auth/profile layer.
   */
  async importRecord(dto: ImportStudentRecordDto, userId: string) {
    const { tenantId } = await this.resolveContext(userId);
    const admissionNumber = normalizeAdmissionNumber(dto.admission_number);

    // INV-TENANCY-002 / INV-TENANCY-024: scoped to the caller's schools and
    // requires a student role row, so a sibling-school or staff profile fails.
    const profile = await resolveLegacyImportProfile(
      this.prisma,
      tenantId,
      userId,
      dto.profile_id,
    );
    const existingStudent = await this.prisma.students.findFirst({
      where: {
        profile_id: dto.profile_id,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (existingStudent) {
      // profiles→students is not unique in the DB. Without this guard a
      // corrected admission number on a retry creates two live student rows
      // for one identity, and profile-based class assignment becomes ambiguous.
      throw new ConflictException('Profile is already linked to a student');
    }

    const enrollmentDate =
      dto.admission_date ??
      (await resolveTenantLocalDate(this.prisma, tenantId));
    const createDto = buildLegacyStudentCreateDto(
      dto,
      profile.full_name,
      admissionNumber,
      enrollmentDate,
    );
    try {
      return await this.mutations.create(createDto, userId, {
        profileId: dto.profile_id,
        currentStatus: dto.status === 'enrolled' ? 'active' : dto.status,
        organizationId: profile.organization_id ?? undefined,
      });
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        const winner = await this.prisma.students.findFirst({
          where: {
            profile_id: dto.profile_id,
            tenant_id: tenantId,
            deleted_at: null,
          },
          select: { id: true },
        });
        if (winner) {
          throw new ConflictException('Profile is already linked to a student');
        }
      }
      throw error;
    }
  }

  /**
   * Assign (or re-assign) a student — resolved by their profile id — to a class.
   * Resolves the class's current section + grade level, then upserts an active
   * enrollment row, withdrawing any other active enrollment first.
   */
  async assignToClass(
    profileId: string,
    classId: string,
    userId: string,
    scope: ActorOrganizationScope,
  ) {
    const { tenantId } = await this.resolveContext(userId);
    const { student, classRow, section } =
      await resolveSchoolScopedClassPlacement(
        this.prisma,
        tenantId,
        profileId,
        classId,
        scope,
      );
    if (!section) {
      throw new BadRequestException('Class has no section to enrol into');
    }

    // R9-09: the demote (transfer the old enrollment) + create (open the new
    // one) must be atomic. Run outside a transaction, a failing create (FK
    // error, unique collision, dropped connection) leaves the just-'transferred'
    // row committed with no replacement, orphaning the student from any class.
    // Mirror EnrollmentsMutationsService.transfer, which wraps the same shape.
    // enrollment_date is @db.Date: resolve tenant-local day (UTC-midnight) before the tx.
    const enrollDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return runStudentSerializableTransaction(this.prisma, async (tx) => {
      // FR-021: a held year takes no stored row; held rows stay as they are.
      // FR-023: this takes the learner-year lock, so it precedes the row lock.
      await assertYearNotHeld(
        tx,
        tenantId,
        student.id,
        classRow.academic_year_id,
      );
      await lockLiveStudentForAssignment(tx, tenantId, student.id);
      const existingTarget = await tx.student_enrollments.findFirst({
        where: {
          student_id: student.id,
          tenant_id: tenantId,
          class_section_id: section.id,
          academic_year_id: classRow.academic_year_id,
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
        },
      });
      // Network/offline retries of the same assignment are idempotent. Closing
      // and recreating it would manufacture a false "transferred" history row.
      if (existingTarget) return existingTarget;

      await assertSectionHasCapacity(tx, tenantId, section.id);
      // Close any other active enrollment so a student has a single active class.
      await closeUnheldEnrollments(tx, tenantId, student.id);

      return tx.student_enrollments.create({
        data: {
          tenant_id: tenantId,
          student_id: student.id,
          class_section_id: section.id,
          grade_level_id: classRow.grade_level_id,
          academic_year_id: classRow.academic_year_id,
          status: ENROLLMENT_STATUS_ENROLLED,
          enrollment_date: enrollDate,
        },
      });
    });
  }
}
