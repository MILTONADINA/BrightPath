import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Roles allowed to mutate ANY grade in the tenant. A plain teacher may only
// touch grades they entered (entered_by).
const PRIVILEGED_GRADE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
  'exam_officer',
];

/**
 * Object-level authorization for grade mutations, kept out of the (god-file
 * limited) GradesCrudService. Privileged roles bypass; a plain teacher may only
 * modify/publish grades they entered themselves.
 */
@Injectable()
export class GradesOwnershipService {
  constructor(private readonly prisma: PrismaService) {}

  private privileged(roles?: string[]): boolean {
    return (roles ?? []).some((r) => PRIVILEGED_GRADE_ROLES.includes(r));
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
      select: { entered_by: true },
    });
    if (grade && grade.entered_by !== userId) {
      throw new ForbiddenException('You can only modify grades you entered');
    }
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
    const assigned = await this.prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        class_section_id: classSectionId,
        subject_id: subjectId,
        teacher_id: userId,
      },
      select: { id: true },
    });
    if (!assigned) {
      throw new ForbiddenException(
        'You can only import grades for a class/subject you are assigned to',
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
    if (!userId || this.privileged(roles) || !gradeIds.length) return;
    const foreign = await this.prisma.grades.count({
      where: {
        deleted_at: null,
        id: { in: gradeIds },
        tenant_id: tenantId,
        entered_by: { not: userId },
      },
    });
    if (foreign > 0) {
      throw new ForbiddenException('You can only modify grades you entered');
    }
  }
}
