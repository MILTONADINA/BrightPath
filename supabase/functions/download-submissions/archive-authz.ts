// Organization-scoped authorization for downloading an assignment's complete
// submission archive.
//
// SECURITY: `user_roles` rows belong to one organization, while a tenant may
// contain many schools. The old handler selected only the role string, so a
// principal/HOD/admin for school A could download every student's submission
// text and attachment bytes for a school-B assignment in the same tenant.
// Capability and organization scope must come from the SAME role row.

export const SUBMISSION_ARCHIVE_ROLES: ReadonlySet<string> = new Set([
  "admin",
  "school_admin",
  "hod",
  "principal",
]);

export interface ArchiveRoleRow {
  role?: unknown;
  /** Exactly NULL is the repository's explicit tenant-wide role convention. */
  organization_id?: unknown;
}

interface AssignmentClassScope {
  organization_id?: unknown;
  tenant_id?: unknown;
}

export interface ArchiveAssignmentScope {
  class_id?: unknown;
  classes?: AssignmentClassScope | AssignmentClassScope[] | null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

/**
 * Resolve the assignment's owning organization from its parent class.
 *
 * `lms_assignments` has no organization_id. Its nullable class_id points at
 * `classes`, whose organization_id is the live school scope. Courses and
 * subjects are only tenant-scoped in the applied schema, so they cannot prove a
 * school. A missing/malformed/cross-tenant class relation therefore resolves to
 * null and can be reached only by the creator or an explicitly tenant-wide role.
 */
export function assignmentOrganizationId(
  assignment: ArchiveAssignmentScope,
  expectedTenantId: string,
): string | null {
  if (!nonEmptyString(assignment.class_id)) return null;
  const embedded = Array.isArray(assignment.classes)
    ? assignment.classes[0]
    : assignment.classes;
  if (!embedded || nonEmptyString(embedded.tenant_id) !== expectedTenantId) {
    return null;
  }
  return nonEmptyString(embedded.organization_id);
}

/**
 * A privileged role authorizes the archive only when that SAME row is either
 * explicitly tenant-wide or bound to the assignment's proven organization.
 * Undefined/malformed scope is denied rather than silently treated as global.
 */
export function hasOrganizationScopedArchiveAccess(
  roles: ReadonlyArray<ArchiveRoleRow> | null | undefined,
  organizationId: string | null,
): boolean {
  return !!roles?.some((row) => {
    if (
      typeof row.role !== "string" ||
      !SUBMISSION_ARCHIVE_ROLES.has(row.role)
    ) {
      return false;
    }
    if (row.organization_id === null) return true;
    const roleOrganization = nonEmptyString(row.organization_id);
    return organizationId !== null && roleOrganization === organizationId;
  });
}
