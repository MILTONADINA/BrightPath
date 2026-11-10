import { ForbiddenException, Logger } from '@nestjs/common';

/**
 * Feature 37 FR-004 / FR-006 (BP-BLUEPRINT-0076-001, BP-BLUEPRINT-0081-001).
 *
 * Backend Prisma runs as service_role and bypasses RLS, so the only isolation
 * on a backend read is the explicit predicate the server derives. This helper
 * turns a request's authority evidence into that predicate and refuses every
 * input that is not server-derived authority:
 *
 * - a family/parent label ("mother", "guardian", a relationship name typed by
 *   a user) that no approved relationship row backs;
 * - a client guard verdict, a client route, a deep link or a header saying the
 *   UI allowed the action;
 * - an identifier taken from a queued/offline client record.
 *
 * Only the tenant from the authenticated principal, the leaf organization ids
 * the role rows grant, and resource ids proven by a server-side relationship
 * lookup produce a predicate. Anything else is ignored as authority.
 */
export interface ServerDerivedScope {
  /** Tenant from the verified principal, never from body/query/headers. */
  tenantId: string;
  /** Leaf organization ids from the caller's own role rows (ADR-006). */
  organizationIds: string[];
  /** Resource ids proven by a server relationship lookup, when required. */
  resourceIds?: string[];
}

/** Request-side claims that must never authorize anything. */
export interface UntrustedAuthorityClaims {
  familyLabel?: string | null;
  clientGuardAllowed?: boolean;
  clientRoute?: string | null;
  deepLink?: string | null;
  queuedIdentifier?: string | null;
}

export interface ScopedPredicate {
  tenant_id: string;
  organization_id: { in: string[] };
  id?: { in: string[] };
}

const logger = new Logger('TenantIsolation');

/**
 * Build the predicate for a service-role query. Untrusted claims are accepted
 * as an argument only so a caller cannot forget them: they never widen or
 * replace the scope. No organization or (when a resource relationship is
 * required) no proven resource means deny, never "all".
 */
export function buildServerScopedPredicate(
  scope: ServerDerivedScope | null,
  untrusted: UntrustedAuthorityClaims,
  options: { requireResource: boolean },
): ScopedPredicate {
  void untrusted;
  if (!scope || !scope.tenantId) {
    logger.warn('Isolation denied: no server-derived tenant');
    throw new ForbiddenException('No authorized scope for this request');
  }
  const organizationIds = [...new Set(scope.organizationIds)].filter(Boolean);
  if (organizationIds.length === 0) {
    logger.warn('Isolation denied: no server-derived school scope');
    throw new ForbiddenException('No authorized scope for this request');
  }
  const predicate: ScopedPredicate = {
    tenant_id: scope.tenantId,
    organization_id: { in: organizationIds },
  };
  if (options.requireResource) {
    const resourceIds = [...new Set(scope.resourceIds ?? [])].filter(Boolean);
    if (resourceIds.length === 0) {
      logger.warn('Isolation denied: no proven resource relationship');
      throw new ForbiddenException('No authorized scope for this request');
    }
    predicate.id = { in: resourceIds };
  }
  return predicate;
}

/**
 * A row the query returned must still match the predicate it was read under.
 * Used as a defence-in-depth assertion in tests and in paths whose rows come
 * from raw SQL: a mismatch is treated as not found (404 semantics upstream),
 * never as a partial disclosure.
 */
export function rowWithinPredicate(
  row: { tenant_id: string; organization_id: string | null; id: string },
  predicate: ScopedPredicate,
): boolean {
  if (row.tenant_id !== predicate.tenant_id) return false;
  if (!row.organization_id) return false;
  if (!predicate.organization_id.in.includes(row.organization_id)) {
    return false;
  }
  if (predicate.id && !predicate.id.in.includes(row.id)) return false;
  return true;
}
