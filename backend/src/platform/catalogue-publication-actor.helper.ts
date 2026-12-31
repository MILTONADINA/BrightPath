import type { NamedApproverRequest } from '../approver-grants/named-approver.service';
import { refusePublication } from './catalogue-publication-validation.helper';

/** The authenticated principal as the request carries it. */
export interface PublicationCaller {
  user?: NamedApproverRequest['user'] & { sub?: string };
}

/** The acting id must be the signed-in person, checked before anything is read:
 * every authority and separation check downstream compares this id. Exact
 * match, so no other spelling of an id gets past those `===` comparisons.
 * A request without a signed-in person acts as nobody. Returns the session's
 * tenant, the only tenant a source read may use.
 */
export function requireSignedInActor(
  caller: PublicationCaller | undefined,
  actorId: string,
): { tenantId: string | null } {
  const user = caller?.user;
  if (!user?.sub || user.sub !== actorId)
    refusePublication('CATALOGUE_ACTOR_MISMATCH');
  return { tenantId: user.tenant_id ?? null };
}
