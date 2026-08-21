import { ForbiddenException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertHodSubjectAuthorityAudited,
  hasHodDepartmentRole,
  isHodDeptBound,
} from './hod-department-guard';

interface BulkOwnershipArgs {
  prisma: PrismaService;
  audit: AuditService;
  gradeIds: string[];
  tenantId: string;
  userId?: string;
  roles?: string[];
  privileged: boolean;
}

/** Apply teacher/HOD union semantics to a batch without growing the service. */
export async function assertCanMutateGradeBatch({
  prisma,
  audit,
  gradeIds,
  tenantId,
  userId,
  roles,
  privileged,
}: BulkOwnershipArgs): Promise<void> {
  if (!userId || privileged || !gradeIds.length) return;
  const hodOnly = isHodDeptBound(roles);
  if (hodOnly || hasHodDepartmentRole(roles)) {
    const rows = await prisma.grades.findMany({
      where: {
        deleted_at: null,
        id: { in: gradeIds },
        tenant_id: tenantId,
        ...(hodOnly ? {} : { entered_by: { not: userId } }),
      },
      select: { subject_id: true },
      // INV-TRUTH-004: this is genuinely input-bounded. The sole production
      // caller receives PublishBulkGradesDto.ids (ArrayMaxSize(500)), and the
      // id IN predicate can return at most one row per supplied grade id.
      take: gradeIds.length,
    });
    for (const subjectId of new Set(rows.map((row) => row.subject_id))) {
      await assertHodSubjectAuthorityAudited(prisma, audit, {
        userId,
        tenantId,
        subjectId,
        roles,
        action: 'mutate-bulk',
        resourceType: 'grades',
        resourceId: subjectId,
        actionNoun: 'grade',
      });
    }
    return;
  }
  const foreign = await prisma.grades.count({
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
