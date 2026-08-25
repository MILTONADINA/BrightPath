import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertHodSubjectAuthorityAudited } from './hod-department-guard';

/** Bind an HOD-only grade action to the canonical headed department. */
export function assertHodGradeSubject(
  prisma: PrismaService,
  audit: AuditService,
  subjectId: string | null,
  resourceId: string,
  tenantId: string,
  userId: string,
  roles: string[] | undefined,
  action: string,
) {
  return assertHodSubjectAuthorityAudited(prisma, audit, {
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
