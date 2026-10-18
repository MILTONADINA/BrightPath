import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  callerRelatedToStudent,
  FileReadCaller,
  FileReadPrisma,
} from './file-read-authz.helper';

/**
 * INV-AUTHZ-029: `entity_type = 'student'` is a read-authorization input
 * (guardians and in-scope staff may read the file), so the caller-supplied
 * binding is only stored when the uploader themselves holds the same
 * relationship to that student (own/linked student, or school scope covering
 * the student's school) in this tenant. Otherwise the confirm is refused and
 * nothing is registered. Other entity types grant no read access.
 */
export async function assertMayBindStudentEntity(
  prisma: FileReadPrisma,
  tenantId: string,
  caller: FileReadCaller,
  entityType: string | undefined,
  entityId: string | undefined,
): Promise<void> {
  if (entityType !== 'student') return;
  if (
    !entityId ||
    !(await callerRelatedToStudent(prisma, tenantId, caller, entityId))
  ) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'The caller may not attach a file to this student',
    );
  }
}
