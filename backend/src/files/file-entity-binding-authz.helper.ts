import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileBindingType } from './file-binding.helper';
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

const SERVER_OWNED_BINDINGS: ReadonlySet<string> = new Set(
  Object.values(FileBindingType),
);

/**
 * `POST /files/confirm` may only carry a plain caller label. The bindings
 * that make a record an attached evidence file (assignment, submission,
 * course material, document) are written ONLY by the owning domain's attach
 * or create transaction, so a client cannot pre-claim one for an arbitrary
 * entity id. The pair is all-or-nothing: an id without a type (or the
 * reverse) is never stored.
 */
export function assertConfirmBindingAllowed(
  entityType: string | undefined,
  entityId: string | undefined,
): void {
  if ((entityType === undefined) !== (entityId === undefined)) {
    throw new BadRequestException(
      'entityType and entityId must be sent together',
    );
  }
  if (entityType !== undefined && SERVER_OWNED_BINDINGS.has(entityType)) {
    throw new BadRequestException(
      `entityType "${entityType}" is bound by the owning resource, not at confirm`,
    );
  }
}
