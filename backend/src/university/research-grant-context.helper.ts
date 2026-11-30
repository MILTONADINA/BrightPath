import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  universityAuthorizationContext,
  type UniversityAuthorizationContext,
} from './university-authorization-context.helper';
import { refuseResearchImpersonation } from './research-impersonation.helper';

/**
 * Feature 77 FR-024 / feature 05 FR-016: the authorization context of a research
 * data grant route. An impersonated request is refused before any read by the
 * shared research rule (research-impersonation.helper.ts): `sub` is then the
 * impersonated user, so reading capability or purpose grants by it would lend
 * that user's research.grant.issue or data access to the impersonator. The
 * denial is logged as a reason counter only (rule 8).
 */
export function researchGrantContext(
  req: RoleScopedRequest,
): UniversityAuthorizationContext {
  refuseResearchImpersonation(req, 'research_grant');
  return universityAuthorizationContext(req);
}
