import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { loadAllCoreSubjectCodes } from './billing-subject-catalog.helper';
import { learnerCohort } from './subject-learner-cohort.helper';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

/**
 * Auto-enroll a student into every CORE subject in the tenant's subject
 * catalog. The student must belong to the caller's tenant (cross-tenant 404).
 * Enrollment is idempotent: subjects the student already has an active (not
 * withdrawn, not soft-deleted) enrollment for are skipped. tenant_id is from
 * the JWT.
 */
@Injectable()
export class BillingSubjectEnrollmentService {
  constructor(private readonly prisma: PrismaService) {}

  async autoEnrollCore(
    userId: string,
    studentId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    const tenantId = u.tenant_id;

    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    assertScopeCoversOrganization(
      organizationScope,
      student.organization_id,
      'the student school',
    );

    const cohort = await learnerCohort(
      this.prisma,
      tenantId,
      student.organization_id,
      studentId,
    );
    const coreSubjects = await loadAllCoreSubjectCodes(
      this.prisma,
      tenantId,
      student.organization_id,
      cohort,
    );

    const existing = await this.prisma.student_subject_enrollments.findMany({
      where: {
        // prisma-scan-allow-unbounded: one student's active subject enrollments
        // are bounded by the subjects they take (tens); a take cap would make
        // the de-dup `already` set below miss rows and re-create enrollments.
        tenant_id: tenantId,
        student_id: studentId,
        withdrawn_at: null,
        deleted_at: null,
      },
      select: { subject_code: true },
    });
    const already = new Set(existing.map((e) => e.subject_code));

    const toEnroll = coreSubjects
      .map((s) => s.subject_code)
      .filter((code) => !already.has(code));

    if (toEnroll.length > 0) {
      // The `already` set only dedups sequential replays; two concurrent
      // submits both see an empty set and both insert. skipDuplicates emits
      // ON CONFLICT DO NOTHING against the partial unique index
      // (tenant_id, student_id, subject_code) WHERE not withdrawn/deleted —
      // migration 20260705* — so a lost race dedups instead of double-enrolling.
      await this.prisma.student_subject_enrollments.createMany({
        data: toEnroll.map((subject_code) => ({
          tenant_id: tenantId,
          student_id: studentId,
          subject_code,
        })),
        skipDuplicates: true,
      });
    }

    return {
      success: true,
      enrolled: toEnroll.length,
      skipped: coreSubjects.length - toEnroll.length,
    };
  }
}
