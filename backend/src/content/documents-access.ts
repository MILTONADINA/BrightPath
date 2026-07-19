import { NotFoundException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';

/**
 * Access levels that restrict a document BEYOND the broad staff READ_ROLES the
 * controller already enforces. 'confidential' / 'admin_only' cover HR / medical
 * / disciplinary / ID attachments that a TEACHER or LIBRARIAN must not be able
 * to read merely by holding a document read-role.
 */
const RESTRICTED_ACCESS_LEVELS: ReadonlySet<string> = new Set([
  'confidential',
  'admin_only',
]);

/**
 * Administrative-leadership roles permitted to read a RESTRICTED document.
 * These are the canonical (normalized) forms RolesGuard attaches to
 * request.userRoles (school_admin→admin, school_owner→owner). Deliberately
 * EXCLUDES TEACHER / LIBRARIAN / BURSAR / REGISTRAR / HOD — least privilege for
 * confidential PII. The uploader always retains access to their own document.
 */
const CONFIDENTIAL_READ_ROLES: ReadonlySet<string> = new Set<string>([
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.ADMIN,
]);

/**
 * Attribute-level authorization for a document's access_level on the
 * read/download path. The controller's @Roles gate proves the caller is SOME
 * staff role in the tenant; this enforces the PER-DOCUMENT confidentiality tier
 * on top of it. Throws a UNIFORM NotFoundException (never a 403 that confirms
 * the row exists) when the caller may not read a restricted document, so a
 * denied caller cannot distinguish "confidential doc I can't see" from
 * "no such doc". Non-restricted levels (staff / staff_only / public / null)
 * pass straight through — the controller's READ_ROLES gate already covers them.
 */
export function assertDocumentAccess(
  doc: { access_level: string | null; uploaded_by: string },
  roles: readonly AppRole[] | undefined,
  userId: string,
): void {
  const level = (doc.access_level ?? '').toLowerCase();
  if (!RESTRICTED_ACCESS_LEVELS.has(level)) return;
  // The uploader always retains access to their own confidential document.
  if (doc.uploaded_by === userId) return;
  if ((roles ?? []).some((r) => CONFIDENTIAL_READ_ROLES.has(r))) return;
  throw new NotFoundException('Document not found');
}
