import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';

/**
 * R72: FAIL-CLOSED access model. Only these levels are broadly staff-readable
 * (any document READ_ROLE); EVERY other value — the portal's own restrictive
 * labels 'owner_only'/'specific_users', 'confidential'/'admin_only', a typo, or
 * any unknown/future label — is treated as RESTRICTED and readable only by the
 * uploader or a CONFIDENTIAL_READ_ROLE. Previously the guard whitelisted the
 * two RESTRICTED strings and let everything else pass, so a PII doc labelled
 * 'owner_only' (the portal's strongest option, never in the old restricted set)
 * leaked to any TEACHER/LIBRARIAN/BURSAR — a fail-OPEN authorization hole.
 */
const NON_RESTRICTED_ACCESS_LEVELS: ReadonlySet<string> = new Set([
  '',
  'public',
  'staff',
  'staff_only',
]);

/**
 * R72: the full set of accepted document access levels — the DTO @IsIn contract
 * (union of the portal's labels and the backend restricted tiers). Rejects an
 * arbitrary/garbage value at the API boundary; the guard above additionally
 * fails closed so even a bypassing unknown value is treated as restricted.
 */
export const DOCUMENT_ACCESS_LEVELS = [
  'public',
  'staff',
  'staff_only',
  'specific_users',
  'owner_only',
  'confidential',
  'admin_only',
] as const;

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
 * Prisma predicate for collection reads. It mirrors assertDocumentAccess so a
 * restricted row is excluded before pagination/counting, rather than leaking
 * through a page or making the page metadata disagree with its visible rows.
 */
export function documentVisibilityWhere(
  roles: readonly AppRole[] | undefined,
  userId: string,
): Prisma.documentsWhereInput {
  if (canReadRestrictedDocuments(roles)) return {};
  return {
    OR: [
      { access_level: null },
      { access_level: { in: [...NON_RESTRICTED_ACCESS_LEVELS] } },
      { uploaded_by: userId },
    ],
  };
}

/** True when a role may read RESTRICTED documents (no per-row visibility filter). */
export function canReadRestrictedDocuments(
  roles: readonly AppRole[] | undefined,
): boolean {
  return (roles ?? []).some((role) => CONFIDENTIAL_READ_ROLES.has(role));
}

/** The access levels any staff reader may see (the SQL form of the predicate above). */
export function nonRestrictedAccessLevels(): string[] {
  return [...NON_RESTRICTED_ACCESS_LEVELS];
}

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
  // R72: fail closed — anything NOT in the broadly-readable set is restricted.
  if (NON_RESTRICTED_ACCESS_LEVELS.has(level)) return;
  // The uploader always retains access to their own confidential document.
  if (doc.uploaded_by === userId) return;
  if ((roles ?? []).some((r) => CONFIDENTIAL_READ_ROLES.has(r))) return;
  throw new NotFoundException('Document not found');
}
