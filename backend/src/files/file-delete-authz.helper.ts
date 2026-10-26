import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorCapabilityOrganizationScope,
  resolveActorRoleRows,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { FileBindingType } from './file-binding.helper';
import { isEndUserRole } from './file-read-authz.helper';

/** Roles `DELETE /files/:id` admits (files-management.controller). */
export const FILE_DELETE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
] as const;

const BOUND_TYPES: ReadonlySet<string> = new Set(
  Object.values(FileBindingType),
);

export interface DeletableFile {
  uploaded_by: string | null;
  entity_type: string | null;
  entity_id: string | null;
}

const notFound = (fileId: string): DomainException =>
  new DomainException(
    ErrorCode.FILE_NOT_FOUND,
    `File with ID "${fileId}" not found`,
  );

/** The school a file belongs to: its student's, else its uploader's role rows. */
async function fileSchoolIds(
  prisma: PrismaService,
  tenantId: string,
  file: DeletableFile,
): Promise<Array<string | null>> {
  if (file.entity_type === 'student' && file.entity_id) {
    const student = await prisma.students.findFirst({
      where: { id: file.entity_id, tenant_id: tenantId },
      select: { organization_id: true },
    });
    return student ? [student.organization_id] : [];
  }
  if (!file.uploaded_by) return [];
  const rows = await resolveActorRoleRows(prisma, tenantId, file.uploaded_by);
  // Staff rows only, like callerRelatedToStudent: the uploader's student or
  // parent row at another school grants that school no authority over the file.
  return rows
    .filter((row) => !isEndUserRole(row.role))
    .map((row) => row.organization_id ?? null);
}

/**
 * file_records has no school column and Prisma bypasses RLS, so a tenant
 * predicate alone lets a one-school admin delete another school's file. A
 * school-scoped caller may delete only its own upload or a file whose owning
 * school (student's school, else a school its uploader holds a STAFF role in) its
 * role rows cover; anything else answers 404 so existence is not confirmed.
 * A file still bound to an assignment, submission, material or document is
 * owned by that record and is refused (409) — its owner's delete detaches it.
 */
export async function assertCallerMayDeleteFile(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  fileId: string,
  file: DeletableFile,
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    FILE_DELETE_ROLES,
  );
  const own = file.uploaded_by !== null && file.uploaded_by === userId;
  if (!scope.tenantWide && !own) {
    const schools = await fileSchoolIds(prisma, tenantId, file);
    if (
      !schools.some((id) => id !== null && scopeCoversOrganization(scope, id))
    ) {
      throw notFound(fileId);
    }
  }
  if (file.entity_type && BOUND_TYPES.has(file.entity_type) && file.entity_id) {
    throw new DomainException(
      ErrorCode.FILE_ALREADY_ATTACHED,
      'The file is attached to a record; remove it from that record instead',
    );
  }
}
