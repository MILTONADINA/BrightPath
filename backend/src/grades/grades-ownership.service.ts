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
import { assertGradesPublishable } from './grades-publish-review.helper';
import {
  authorizeGradeDraft,
  type GradeDraftTarget,
} from './grades-write-authority.helper';

/**
 * Object-level narrowing for grade mutations AFTER the list A grant (decided
 * first, grades-write-authority.helper). Tenant-wide roles skip the narrowing;
 * a plain HOD is bound to their department's subjects; a plain teacher may
 * only modify grades they entered.
 */
@Injectable()
export class GradesOwnershipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Publish is a review transition: capability first (no existence oracle). */
  assertCanPublish(ids: string[], tenantId: string, principalId: string) {
    return assertGradesPublishable(this.prisma, tenantId, principalId, ids);
  }

  /** Draft writes: BP-GRADE-DRAFT-001 first (grades-write-authority.helper). */
  authorizeDraft(t: GradeDraftTarget, tenantId: string, who: string) {
    return authorizeGradeDraft(this.prisma, t, tenantId, who);
  }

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

  /** Throw unless a plain teacher is assigned to this class+subject. */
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
   * Throw unless the caller may import grades for EVERY distinct (class,
   * subject) pair in the dtos (create/upsert/bulk carry many pairs, so one body
   * check is insufficient). Privileged roles bypass.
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
