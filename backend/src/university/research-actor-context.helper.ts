/**
 * Feature 77 FR-038: a research write acts in the school the request names, and
 * carries the provider session its second factor is read for.
 */
import type { RoleScopedRequest } from '../auth/roles.guard';
import { getNamedOrganizationIds } from '../auth/authorization-snapshot.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

export type ResearchActor = Pick<
  UniversityAuthorizationContext,
  'tenantId' | 'userId'
> & { readonly sessionId?: string | null };

export type ResearchActorContext = UniversityAuthorizationContext & {
  readonly sessionId?: string | null;
};

export function sessionIdOf(req: RoleScopedRequest): string | null {
  return (req.user as { sessionId?: string } | undefined)?.sessionId ?? null;
}

/** A named school narrows the schools the request may act in; it adds none. */
export function actingResearchContext(
  context: UniversityAuthorizationContext,
  req: RoleScopedRequest,
): ResearchActorContext {
  const named = getNamedOrganizationIds(req, []);
  const held = context.organizationScope;
  const organizationScope = named.length
    ? {
        tenantWide: false,
        organizationIds: named.filter(
          (id) => held.tenantWide || held.organizationIds.includes(id),
        ),
      }
    : held;
  return { ...context, organizationScope, sessionId: sessionIdOf(req) };
}
