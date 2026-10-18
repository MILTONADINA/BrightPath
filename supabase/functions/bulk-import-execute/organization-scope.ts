// Organization scoping for bulk imports (F1147).
//
// THE BUG THIS REPLACES: the import resolved its target organization with
//   .from("organizations").select("id").eq("tenant_id", tenantId)
//     .order("created_at", { ascending: true }).limit(1).maybeSingle()
// i.e. the tenant's OLDEST organization, whatever the caller intended. Nothing in
// the request or the caller's membership selected it. `organizations` is not
// unique per tenant (it carries parent_organization_id and tenants carry
// max_schools), so a multi-school tenant importing a roster for school B had
// every student/staff row stamped with school A — possibly an inactive one — and
// no error anywhere. The service-role client bypasses RLS, so an explicit,
// caller-authorized organization id is the only scoping that exists here.

import { canInviteRole } from "../_shared/invitation-roles.ts";
//
// THE CONTRACT NOW:
//   * An explicit organizationId is looked up by (id, tenant_id) — a foreign
//     tenant's id can never resolve — must be active, and must be inside the
//     caller's own organization scope unless the caller holds a tenant-wide role
//     (a `user_roles` row with organization_id IS NULL).
//   * With no explicit organizationId we derive it, and derive it only when it is
//     UNAMBIGUOUS: exactly one active organization in the caller's scope. Two or
//     more is a 400 asking for the id, never a silent guess.
//   * A failed read is raised, never rendered as "no organization" or "not
//     permitted" (see resolveImportOrganization).

export interface OrganizationRow {
  id?: unknown;
  name?: unknown;
  is_active?: unknown;
}

export interface ImportOrganizationOption {
  id: string;
  name: string;
}

/** A `user_roles` row for the caller inside their tenant. */
export interface CallerRoleRow {
  role?: unknown;
  organization_id?: unknown;
}

export type OrganizationResolution =
  | { ok: true; organizationId: string }
  | { ok: false; status: number; error: string; code?: string };

export interface CallerOrganizationScope {
  /** True when the caller holds at least one role with no organization_id. */
  tenantWide: boolean;
  /** Distinct organization ids the caller is explicitly scoped to. */
  organizationIds: string[];
}

export interface OrganizationScopeClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
}

export const ORGANIZATION_REQUIRED_CODE = "ORGANIZATION_REQUIRED";

/**
 * The largest tenant-organization set this resolver can reason about
 * COMPLETELY. `organizations` has no ordering guarantee without an ORDER BY,
 * and the import must never be routed by creation order (see the header note
 * and the fake in organization-scope_test.ts, which throws on `.order()`), so
 * past this size the resolver cannot know which organizations it did not see.
 */
export const TENANT_ORGANIZATION_MAX_CANDIDATES = 50;

/**
 * Bound on the tenant-organization scan: the ceiling above PLUS one probe row,
 * fetched purely so a truncated read is detectable.
 *
 * INV-TRUTH-004: the previous `.limit(50)` was counted as the complete set to
 * make two TERMINAL decisions — `candidates.length === 1` silently auto-selects
 * an organization and stamps every imported student/staff row with it, and
 * `candidates.length === 0` refuses a legitimate import outright. A tenant with
 * more than 50 organizations, of which the unordered 50-row slice happened to
 * contain one (or none) of the caller's active ones, therefore imported a whole
 * roster into the WRONG school, or was denied. With the probe row, a truncated
 * read is recognised and answered with ORGANIZATION_REQUIRED — asking the
 * caller to name the organization, which is always available to them — instead
 * of guessing or denying.
 */
export const TENANT_ORGANIZATION_SCAN_LIMIT =
  TENANT_ORGANIZATION_MAX_CANDIDATES + 1;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOT_PERMITTED = "Not permitted to import into this organization";

function trimmedString(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  return null;
}

/** `is_active` is nullable with a `true` default — only an explicit false is off. */
function isActive(org: OrganizationRow): boolean {
  return org.is_active !== false;
}

function sameId(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

export function importOrganizationOptions(
  organizations: readonly OrganizationRow[],
  callerRoles: CallerRoleRow[] | null | undefined,
): ImportOrganizationOption[] {
  const scope = callerOrganizationScope(callerRoles);
  return organizations
    .filter(isActive)
    .map((organization) => {
      const id = trimmedString(organization.id);
      if (!id) return null;
      if (
        !scope.tenantWide &&
        !scope.organizationIds.some((candidate) => sameId(candidate, id))
      ) return null;
      return {
        id,
        name: trimmedString(organization.name) ?? id,
      };
    })
    .filter((option): option is ImportOrganizationOption => option !== null)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function listImportOrganizationOptions(
  client: OrganizationScopeClient,
  args: {
    tenantId: string;
    callerRoles: CallerRoleRow[] | null | undefined;
  },
): Promise<{ organizations: ImportOrganizationOption[]; hasMore: boolean }> {
  const { data, error } = await client
    .from("organizations")
    .select("id, name, is_active")
    .eq("tenant_id", args.tenantId)
    .limit(TENANT_ORGANIZATION_SCAN_LIMIT);
  if (error) throw new Error(readErrorMessage(error));
  const rows = Array.isArray(data) ? data as OrganizationRow[] : [];
  const hasMore = rows.length >= TENANT_ORGANIZATION_SCAN_LIMIT;
  return {
    organizations: importOrganizationOptions(
      rows.slice(0, TENANT_ORGANIZATION_MAX_CANDIDATES),
      args.callerRoles,
    ),
    hasMore,
  };
}

/**
 * Read the caller's intended organization out of the raw request envelope. The
 * portal posts a flat envelope; the legacy shape nests under `options`. Absent
 * (null) means "derive it", which only succeeds when unambiguous.
 */
export function readRequestedOrganizationId(
  body: Record<string, unknown>,
): string | null {
  const nested = body.options && typeof body.options === "object" &&
      !Array.isArray(body.options)
    ? body.options as Record<string, unknown>
    : {};
  return trimmedString(body.organizationId) ??
    trimmedString(body.organization_id) ??
    trimmedString(nested.organizationId) ??
    trimmedString(nested.organization_id);
}

/**
 * Split the caller's roles into "tenant-wide" (organization_id IS NULL, e.g. a
 * tenant owner/administrator) and the explicit organizations they are scoped to.
 */
export function callerOrganizationScope(
  rows: CallerRoleRow[] | null | undefined,
): CallerOrganizationScope {
  let tenantWide = false;
  const organizationIds: string[] = [];
  for (const row of rows ?? []) {
    const role = trimmedString(row?.role);
    // Capability and organization scope must come from the SAME role row. An
    // admin@A row plus a teacher@B membership cannot lend account-provisioning
    // authority to B, and a tenant-wide end-user row cannot widen an org-bound
    // administrator.
    if (!role || !canInviteRole(role, "student").ok) continue;
    const id = trimmedString(row?.organization_id);
    if (id === null) {
      tenantWide = true;
      continue;
    }
    if (!organizationIds.some((existing) => sameId(existing, id))) {
      organizationIds.push(id);
    }
  }
  return { tenantWide, organizationIds };
}

/**
 * Pure decision: given the requested id (already looked up under the caller's
 * tenant) or the tenant's organizations, plus the caller's role scope, return the
 * organization every imported row must be stamped with — or the refusal.
 */
export function decideImportOrganization(input: {
  requestedOrganizationId: string | null;
  requestedOrganization: OrganizationRow | null;
  tenantOrganizations: OrganizationRow[];
  /**
   * True when the tenant-organization read hit its scan limit, i.e.
   * `tenantOrganizations` is a SLICE and not the tenant's whole set. Defaults
   * to false so the requested-id path (which reads exactly one row) and direct
   * unit callers are unaffected.
   */
  tenantOrganizationsTruncated?: boolean;
  callerRoles: CallerRoleRow[] | null | undefined;
}): OrganizationResolution {
  const scope = callerOrganizationScope(input.callerRoles);
  const requested = input.requestedOrganizationId;

  if (requested !== null) {
    if (!UUID_RE.test(requested)) {
      return {
        ok: false,
        status: 400,
        error: "organizationId must be a valid UUID",
      };
    }
    const org = input.requestedOrganization;
    const resolvedId = org ? trimmedString(org.id) : null;
    // The lookup is scoped by (id, tenant_id): no row means the organization is
    // not in the caller's tenant. Answer identically to an out-of-scope
    // organization so existence in another tenant is never disclosed.
    if (!org || !resolvedId || !sameId(resolvedId, requested)) {
      return { ok: false, status: 403, error: NOT_PERMITTED };
    }
    if (!isActive(org)) {
      return {
        ok: false,
        status: 400,
        error: "Target organization is inactive",
      };
    }
    if (
      !scope.tenantWide &&
      !scope.organizationIds.some((id) => sameId(id, resolvedId))
    ) {
      return { ok: false, status: 403, error: NOT_PERMITTED };
    }
    return { ok: true, organizationId: resolvedId };
  }

  const activeTenantOrganizationIds = input.tenantOrganizations
    .filter((org) => isActive(org))
    .map((org) => trimmedString(org.id))
    .filter((id): id is string => id !== null);

  const candidates = scope.tenantWide
    ? activeTenantOrganizationIds
    : activeTenantOrganizationIds.filter((id) =>
      scope.organizationIds.some((scoped) => sameId(scoped, id))
    );

  // INV-TRUTH-004: a truncated read is not a candidate set. "Exactly one" and
  // "none at all" are both unprovable when organizations were left unread, and
  // both of those branches are terminal (silent auto-selection / outright
  // denial). Fall through to the ambiguous answer, which asks the caller for the
  // organizationId rather than inventing or refusing one.
  if (!input.tenantOrganizationsTruncated) {
    if (candidates.length === 1) {
      return { ok: true, organizationId: candidates[0] };
    }
    if (candidates.length === 0) {
      return {
        ok: false,
        status: 400,
        // Response shape preserved for the pre-existing "tenant has no
        // organization at all" case; a scope miss gets its own message.
        error: input.tenantOrganizations.length === 0
          ? "No organization for tenant"
          : "No active organization is in scope for this caller",
      };
    }
  }
  return {
    ok: false,
    status: 400,
    code: ORGANIZATION_REQUIRED_CODE,
    error:
      "This tenant has more than one organization: specify organizationId for the import",
  };
}

/**
 * Resolve + authorize the import's target organization.
 *
 * A read failure THROWS (the caller turns it into a 500). It must never degrade
 * into a 400 "No organization for tenant" or a 403: an outage would then look
 * like a legitimate configuration or permission answer.
 */
export async function resolveImportOrganization(
  client: OrganizationScopeClient,
  args: {
    tenantId: string;
    requestedOrganizationId: string | null;
    callerRoles: CallerRoleRow[] | null | undefined;
  },
): Promise<OrganizationResolution> {
  const requested = args.requestedOrganizationId;

  if (requested !== null) {
    if (!UUID_RE.test(requested)) {
      // Never hand a malformed id to PostgREST: `.eq("id", "abc")` fails with a
      // uuid syntax error and would surface as a 500 instead of a 400.
      return {
        ok: false,
        status: 400,
        error: "organizationId must be a valid UUID",
      };
    }
    const { data, error } = await client
      .from("organizations")
      .select("id, is_active")
      .eq("id", requested)
      .eq("tenant_id", args.tenantId)
      .maybeSingle();
    if (error) throw new Error(readErrorMessage(error));
    return decideImportOrganization({
      requestedOrganizationId: requested,
      requestedOrganization: (data ?? null) as OrganizationRow | null,
      tenantOrganizations: [],
      callerRoles: args.callerRoles,
    });
  }

  const { data, error } = await client
    .from("organizations")
    .select("id, is_active")
    .eq("tenant_id", args.tenantId)
    .limit(TENANT_ORGANIZATION_SCAN_LIMIT);
  if (error) throw new Error(readErrorMessage(error));
  const tenantOrganizations = Array.isArray(data)
    ? data as OrganizationRow[]
    : [];
  return decideImportOrganization({
    requestedOrganizationId: null,
    requestedOrganization: null,
    tenantOrganizations,
    // The scan asks for one row more than it can reason about; getting that
    // many back proves the tenant has organizations this read did not see.
    tenantOrganizationsTruncated:
      tenantOrganizations.length >= TENANT_ORGANIZATION_SCAN_LIMIT,
    callerRoles: args.callerRoles,
  });
}

function readErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return "organization lookup failed";
}
