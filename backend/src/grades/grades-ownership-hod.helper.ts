import { ForbiddenException, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertHodSubjectAuthorityAudited } from './hod-department-guard';

const logger = new Logger('GradesImportAuthorization');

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

/**
 * Ledger grades-16 follow-up (R5): an HOD denial on a grade import is logged
 * (CLAUDE.md rule 8). The row names the actor and the action only, with no
 * subject id, resource id or payload. A failed audit write never replaces the
 * 403; it is logged at warn so the failure stays visible (INV-SEC-010).
 */
export async function assertHodGradeImportSubject(
  prisma: PrismaService,
  audit: AuditService,
  subjectId: string | null,
  tenantId: string,
  userId: string,
  roles: string[] | undefined,
): Promise<void> {
  try {
    await assertHodGradeSubject(
      prisma,
      audit,
      subjectId,
      subjectId ?? '',
      tenantId,
      userId,
      roles,
      'import',
    );
  } catch (error) {
    if (error instanceof ForbiddenException) {
      await audit
        .record({
          tenantId,
          userId,
          action: 'grades.import.denied',
          resourceType: 'grades',
        })
        .catch(() => {
          logger.warn('Grade import denial audit row not persisted');
        });
    }
    throw error;
  }
}
