import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ROLE_HIERARCHY } from '../auth/app-roles';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversRecordOrganization,
} from '../common/organization-scope.helper';

/** Caller identity used to resolve a relationship to one file record. */
export interface FileReadCaller {
  userId: string;
  roles: string[];
}

/** The file_records columns a read decision depends on. */
export interface FileReadSubject {
  id: string;
  category: string | null;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
}

export type FileReadPrisma = Pick<
  PrismaService,
  'students' | 'guardians' | 'user_roles' | 'conversation_messages'
>;

/** End-user roles (PARENT 80 / STUDENT 100) hold no school authority. */
const END_USER_LEVEL = 80;

export function isEndUserRole(role: string): boolean {
  const level = ROLE_HIERARCHY[role];
  return level !== undefined && level >= END_USER_LEVEL;
}

/**
 * INV-AUTHZ-029: a file read is authorized by a current relationship between
 * the caller and the file's resource — never by role rank alone. The closed
 * relationship catalogue is:
 *
 *   - any category: the caller uploaded the file;
 *   - `chat_attachment`: the caller is an active participant of a conversation
 *     whose message references this exact file id;
 *   - `entity_type = 'student'`: a PARENT/STUDENT caller is the student or a
 *     linked guardian; a staff caller holds a role row whose school scope
 *     covers the student's school;
 *   - every other entity type / category: uploader only.
 *
 * Callers with no roles hold no relationship except uploader. The decision is
 * boolean so the service can answer 404 without confirming existence.
 */
export async function callerMayReadFile(
  prisma: FileReadPrisma,
  tenantId: string,
  caller: FileReadCaller,
  file: FileReadSubject,
): Promise<boolean> {
  if (!caller.userId || !tenantId) return false;
  if (file.uploaded_by !== null && file.uploaded_by === caller.userId) {
    return true;
  }
  if (file.category === 'chat_attachment') {
    return callerIsAttachmentParticipant(prisma, tenantId, caller, file.id);
  }
  if (file.entity_type === 'student' && file.entity_id) {
    return callerRelatedToStudent(prisma, tenantId, caller, file.entity_id);
  }
  return false;
}

/** Membership is evaluated against the conversation that carries the file. */
async function callerIsAttachmentParticipant(
  prisma: FileReadPrisma,
  tenantId: string,
  caller: FileReadCaller,
  fileId: string,
): Promise<boolean> {
  const carrier = await prisma.conversation_messages.findFirst({
    where: {
      tenant_id: tenantId,
      attachments: { path: ['fileId'], equals: fileId },
      conversations: {
        conversation_participants: {
          some: { user_id: caller.userId, tenant_id: tenantId, left_at: null },
        },
      },
    },
    select: { id: true },
  });
  return carrier !== null;
}

export async function callerRelatedToStudent(
  prisma: FileReadPrisma,
  tenantId: string,
  caller: FileReadCaller,
  studentId: string,
): Promise<boolean> {
  if (caller.roles.length === 0) return false;
  const endUserRoles = caller.roles.filter(isEndUserRole);
  const hasStaffAuthority = endUserRoles.length < caller.roles.length;

  if (endUserRoles.length > 0) {
    try {
      // Only the end-user subset is passed: the guard's own staff bypass must
      // never be reachable from this relationship check.
      await validateParentChildAccess(
        prisma,
        caller.userId,
        studentId,
        endUserRoles,
        tenantId,
      );
      return true;
    } catch {
      // fall through to a staff relationship, if any
    }
  }
  if (!hasStaffAuthority) return false;

  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!student) return false;
  // Scope comes only from the role rows that grant the staff authority used
  // here: a student/parent row at another school must never widen it.
  const staffRoles = caller.roles.filter((role) => !isEndUserRole(role));
  try {
    const scope = await resolveActorCapabilityOrganizationScope(
      prisma,
      tenantId,
      caller.userId,
      staffRoles,
    );
    return scopeCoversRecordOrganization(scope, student.organization_id);
  } catch (err) {
    if (err instanceof ForbiddenException) return false;
    throw err;
  }
}
