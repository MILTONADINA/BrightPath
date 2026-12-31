import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { PublicationActor } from '../admissions/admissions-policy-publication-input.helper';

/** The publisher is only ever the session's person in the session's tenant. */
export function publicationActor(req: AuthenticatedRequest): PublicationActor {
  return { tenantId: req.user.tenant_id ?? '', userId: req.user.sub };
}

/** Writes per principal (SECURITY_SPEC 1.2, provisional). */
export const PUBLICATION_WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };
