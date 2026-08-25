import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { hasHodDepartmentRole, isHodDeptBound } from './hod-department-guard';
import {
  gradeRolesEffectiveAtTarget,
  isPrivilegedGradeRole,
  loadGradeWriteTarget,
} from './grades-write-organization.guard';
import {
  assignmentMatchesTarget,
  loadEffectiveTeachingAssignments,
  resolveTeachingTarget,
} from '../teacher/teacher-effective-assignment.helper';
import { assertHodGradeSubject } from './grades-ownership-hod.helper';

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

  /** Throw unless the caller may mutate this single grade. */
  async assertCanMutate(
    gradeId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ): Promise<void> {
    if (!userId) return;
    const target = await loadGradeWriteTarget(this.prisma, gradeId, tenantId);
    if (!target) return; // not found → the write itself no-ops/404s tenant-scoped
    const effective = await gradeRolesEffectiveAtTarget(
      this.prisma,
      tenantId,
      userId,
      roles ?? [],
      target.organizationId,
    );
    if (isPrivilegedGradeRole(effective)) return;
    if (isHodDeptBound(effective)) {
      await assertHodGradeSubject(
        this.prisma,
        this.audit,
        target.subjectId,
        gradeId,
        tenantId,
        userId,
        effective,
        'mutate',
      );
      return;
    }
    if (target.enteredBy === userId) return;
    if (hasHodDepartmentRole(effective)) {
      await assertHodGradeSubject(
        this.prisma,
        this.audit,
        target.subjectId,
        gradeId,
        tenantId,
        userId,
        effective,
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
    if (!userId) return;
    const target = await resolveTeachingTarget(
      this.prisma,
      tenantId,
      classSectionId,
    );
    const effective = await gradeRolesEffectiveAtTarget(
      this.prisma,
      tenantId,
      userId,
      roles ?? [],
      target.organizationId,
    );
    if (isPrivilegedGradeRole(effective)) return;
    if (isHodDeptBound(effective)) {
      await assertHodGradeSubject(
        this.prisma,
        this.audit,
        subjectId,
        subjectId,
        tenantId,
        userId,
        effective,
        'import',
      );
      return;
    }
    const assignments = await loadEffectiveTeachingAssignments(
      this.prisma,
      tenantId,
      userId,
      {
        tenantWide: false,
        organizationIds: target.organizationId ? [target.organizationId] : [],
      },
    );
    if (
      assignments.some((assignment) =>
        assignmentMatchesTarget(assignment, target, subjectId),
      )
    ) {
      return;
    }
    if (hasHodDepartmentRole(effective)) {
      await assertHodGradeSubject(
        this.prisma,
        this.audit,
        subjectId,
        subjectId,
        tenantId,
        userId,
        effective,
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
    if (!userId) return;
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
    for (const gradeId of [...new Set(gradeIds)]) {
      await this.assertCanMutate(gradeId, tenantId, userId, roles);
    }
  }
}
