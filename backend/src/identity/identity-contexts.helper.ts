import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import type {
  IdentityContextDto,
  IdentityContextListDto,
  IdentityContextListQueryDto,
} from './dto/identity-account.dto';

/**
 * US-21.6 / FR-015 / FR-009: the contexts a principal may select are derived
 * only from its live role rows in the session tenant. A host name, header,
 * body, token role or previously selected context can never add one.
 *
 * A principal is single-tenant today (profiles.tenant_id), so the list holds
 * contexts of the session tenant only; multi-tenant membership records do not
 * exist yet (spec "Key Entities": TenantMembership).
 */

/** Distinct contexts, tenant-wide first, then schools in id order. */
export function contextsFromRoleRows(
  tenantId: string,
  rows: readonly ActorRoleRow[],
): IdentityContextDto[] {
  const schools = new Set<string>();
  let tenantWide = false;
  for (const row of rows) {
    if (row.organization_id === null || row.organization_id === undefined) {
      tenantWide = true;
    } else {
      schools.add(row.organization_id);
    }
  }
  const out: IdentityContextDto[] = [];
  if (tenantWide) out.push({ tenant_id: tenantId, organization_id: null });
  for (const id of [...schools].sort()) {
    out.push({ tenant_id: tenantId, organization_id: id });
  }
  return out;
}

/** The most contexts one page of GET identity/contexts returns. */
export const CONTEXT_PAGE_MAX = 100;
/** Resumes after a page that ended on the tenant-wide context (no school id). */
export const CONTEXT_CURSOR_AFTER_TENANT =
  '00000000-0000-0000-0000-000000000000';

/**
 * One page (at most 100) of the principal's contexts in list order, with
 * declared completeness and the cursor of the next page: the school id of the
 * last context returned. The page query never widens the set; it only cuts it.
 */
export function pageContexts(
  contexts: readonly IdentityContextDto[],
  query: Pick<IdentityContextListQueryDto, 'limit' | 'cursor'> = {},
): IdentityContextListDto {
  const limit = Math.min(
    Math.max(Math.trunc(query.limit ?? CONTEXT_PAGE_MAX), 1),
    CONTEXT_PAGE_MAX,
  );
  const cursor = query.cursor?.toLowerCase();
  const rest = cursor
    ? contexts.filter(
        (c) => c.organization_id !== null && c.organization_id > cursor,
      )
    : contexts;
  const items = rest.slice(0, limit);
  const more = rest.length > limit;
  const last = items[items.length - 1];
  return {
    items,
    complete: !more,
    next_cursor: more
      ? (last.organization_id ?? CONTEXT_CURSOR_AFTER_TENANT)
      : null,
  };
}

/** Uniform refusal: never says whether the school exists. */
export function contextDenied(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTEXT_DENIED,
    'This context is not available.',
  );
}

/**
 * Revalidate a requested selection against the live rows read for THIS
 * request. A membership removed between list and select is denied, while the
 * principal's other contexts stay selectable (BP-BLUEPRINT-0044-R01).
 */
export function selectContext(
  tenantId: string,
  liveRows: readonly ActorRoleRow[],
  organizationId: string | null,
): IdentityContextDto {
  const match = contextsFromRoleRows(tenantId, liveRows).find(
    (c) => c.organization_id === organizationId,
  );
  if (!match) throw contextDenied();
  return match;
}
