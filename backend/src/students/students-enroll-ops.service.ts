import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { ImportStudentRecordDto } from './dto/import-student-record.dto';
import {
  ENROLLED_STATUSES,
  ENROLLMENT_STATUS_ENROLLED,
} from './enrollment-status';

/**
 * Students Enroll-Ops Service
 *
 * Backs the legacy CSV-import flow: create a student row from an already-created
 * profile, and (re)assign a student to a class section. tenant_id and
 * organization_id are always derived from the caller's JWT, never the body.
 */
@Injectable()
export class StudentsEnrollOpsService {
  constructor(private readonly prisma: PrismaService) {}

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
    const { tenantId, organizationId } = await this.resolveContext(userId);

    const profile = await this.prisma.profiles.findFirst({
      where: { id: dto.profile_id, tenant_id: tenantId },
      select: { full_name: true },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found for this tenant');
    }

    const nameParts = (profile.full_name ?? '').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Student';
    const lastName =
      nameParts.length > 1
        ? nameParts.slice(1).join(' ')
        : dto.admission_number;

    return this.prisma.students.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        profile_id: dto.profile_id,
        admission_number: dto.admission_number,
        first_name: firstName,
        last_name: lastName,
        date_of_birth: new Date('2000-01-01'),
        gender: 'unspecified',
        enrollment_date: dto.admission_date
          ? new Date(dto.admission_date)
          : new Date(),
        // 'enrolled' → 'active' (canonical attending value; active-count readers
        // match only 'active', so a raw 'enrolled' would drop the student).
        current_status:
          dto.status === 'enrolled' ? 'active' : (dto.status ?? 'active'),
        guardian_name: dto.guardian_name ?? null,
        guardian_phone: dto.guardian_phone ?? null,
        guardian_email: dto.guardian_email ?? null,
        guardian_relationship: dto.guardian_relationship ?? null,
        notes: dto.medical_info ?? null,
      },
    });
  }

  /**
   * Assign (or re-assign) a student — resolved by their profile id — to a class.
   * Resolves the class's current section + grade level, then upserts an active
   * enrollment row, withdrawing any other active enrollment first.
   */
  async assignToClass(profileId: string, classId: string, userId: string) {
    const { tenantId } = await this.resolveContext(userId);

    const student = await this.prisma.students.findFirst({
      where: { profile_id: profileId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found for profile');
    }

    const classRow = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { grade_level_id: true, academic_year_id: true },
    });
    if (!classRow) {
      throw new NotFoundException('Class not found');
    }

    const section = await this.prisma.class_sections.findFirst({
      where: { tenant_id: tenantId, class_id: classId },
      select: { id: true },
    });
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
    return this.prisma.$transaction(async (tx) => {
      // Close any other active enrollment so a student has a single active class.
      await tx.student_enrollments.updateMany({
        where: {
          student_id: student.id,
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
        },
        data: { status: 'transferred', updated_at: new Date() },
      });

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
