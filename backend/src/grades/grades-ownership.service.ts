import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  hasHodDepartmentRole,
  isHodDeptBound,
  assertHodSubjectAuthorityAudited,
} from './hod-department-guard';
import { assertCanMutateGradeBatch } from './grades-bulk-ownership.helper';

// Roles allowed to mutate ANY grade in the tenant. NOTE: `hod` is intentionally
// NOT here — R76 dept-binds a plain HOD to their own department's subjects (see
// assertHodGrade); tenant-wide bypass is only for admin/exam-officer-tier roles.
// A plain teacher may only touch grades they entered (entered_by).
const PRIVILEGED_GRADE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'exam_officer',
];

/**
 * Object-level authorization for grade mutations, kept out of the (god-file
 * limited) GradesCrudService. Tenant-wide roles bypass; a plain HOD is bound to
 * their department's subjects; a plain teacher may only modify grades they
 * entered themselves.
 */
@Injectable()
export class GradesOwnershipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private privileged(roles?: string[]): boolean {
    return (roles ?? []).some((r) => PRIVILEGED_GRADE_ROLES.includes(r));
  }

  /** R76: bind an HOD-only caller to their department for this subject. */
  private assertHodSubject(
    subjectId: string | null,
    resourceId: string,
    tenantId: string,
    userId: string,
    roles: string[] | undefined,
    action: string,
  ) {
    return assertHodSubjectAuthorityAudited(this.prisma, this.audit, {
      userId,
      tenantId,
      subjectId,
      roles,
      action,
      resourceType: 'grades',
      resourceId,
      actionNoun: 'grade',
    });
  }

  /** Throw unless the caller may mutate this single grade. */
  async assertCanMutate(
    gradeId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ): Promise<void> {
    if (!userId || this.privileged(roles)) return;
    const grade = await this.prisma.grades.findFirst({
      where: { deleted_at: null, id: gradeId, tenant_id: tenantId },
      select: { entered_by: true, subject_id: true },
    });
    if (!grade) return; // not found → the write itself no-ops/404s tenant-scoped
    if (isHodDeptBound(roles)) {
      await this.assertHodSubject(
        grade.subject_id,
        gradeId,
        tenantId,
        userId,
        roles,
        'mutate',
      );
      return;
    }
    if (grade.entered_by === userId) return;
    if (hasHodDepartmentRole(roles)) {
      await this.assertHodSubject(
        grade.subject_id,
        gradeId,
        tenantId,
        userId,
        roles,
        'mutate',
      );
      return;
    }
    throw new ForbiddenException('You can only modify grades you entered');
  }

  /**
   * Throw unless the caller may import grades for this class+subject. A plain
   * teacher must be assigned to it (class_subjects.teacher_id); privileged
   * roles bypass.
   */
  async assertCanImport(
    classSectionId: string,
    subjectId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ): Promise<void> {
    if (!userId || this.privileged(roles)) return;
    if (isHodDeptBound(roles)) {
      await this.assertHodSubject(
        subjectId,
        subjectId,
        tenantId,
        userId,
        roles,
        'import',
      );
      return;
    }
    const assigned = await this.prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        class_section_id: classSectionId,
        subject_id: subjectId,
        teacher_id: userId,
      },
      select: { id: true },
    });
    if (assigned) return;
    if (hasHodDepartmentRole(roles)) {
      await this.assertHodSubject(
        subjectId,
        subjectId,
        tenantId,
        userId,
        roles,
        'import',
      );
      return;
    }
    throw new ForbiddenException(
      'You can only import grades for a class/subject you are assigned to',
    );
  }

  /**
   * Throw unless the caller may import grades for EVERY (class, subject) pair in
   * the given dtos. The create/upsert/bulk paths accept arrays carrying many
   * distinct (class_id, subject_id) pairs, so a single body check is
   * insufficient: dedupe the pairs and assert each one. Privileged roles bypass.
   */
  async assertCanImportMany(
    pairs: { classSectionId: string; subjectId: string }[],
    tenantId: string,
    userId?: string,
    roles?: string[],
  ): Promise<void> {
    if (!userId || this.privileged(roles)) return;
    const seen = new Set<string>();
    for (const { classSectionId, subjectId } of pairs) {
      const key = `${classSectionId}\0${subjectId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await this.assertCanImport(
        classSectionId,
        subjectId,
        tenantId,
        userId,
        roles,
      );
    }
  }

  /** Throw unless the caller may mutate ALL the given grades. */
  async assertCanMutateMany(
    gradeIds: string[],
    tenantId: string,
    userId?: string,
    roles?: string[],
  ): Promise<void> {
    return assertCanMutateGradeBatch({
      prisma: this.prisma,
      audit: this.audit,
      gradeIds,
      tenantId,
      userId,
      roles,
      privileged: this.privileged(roles),
    });
  }
}
