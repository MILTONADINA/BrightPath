import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  universityAuthorizationContext,
  type UniversityAuthorizationContext,
} from './university-authorization-context.helper';

const logger = new Logger('ResearchImpersonation');

/** The two research surfaces that refuse impersonation, each with its own text. */
const SURFACES = {
  research_grant: 'Research data grants are not available while impersonating',
  research_route:
    'Research authority routes are not available while impersonating',
} as const;

export type ResearchImpersonationSurface = keyof typeof SURFACES;

/**
 * Feature 77 FR-022 / FR-024 with feature 05 FR-016: the one research-wide
 * impersonation rule. Under impersonation the strategy sets `sub` to the
 * impersonated user, so reading capability, relationship or purpose grants by
 * it would lend that user's research authority to the impersonator. The
 * request is refused before any read; the denial is logged as a reason counter
 * only, with no user, tenant, project or session identifier (rule 8).
 */
export function refuseResearchImpersonation(
  req: RoleScopedRequest,
  surface: ResearchImpersonationSurface,
): void {
  if (!isImpersonatedRequest(req)) return;
  logger.warn(`${surface}_denied_total{reason=impersonated}`);
  throw new DomainException(
    ErrorCode.AUTH_IMPERSONATION_DENIED,
    SURFACES[surface],
  );
}

/**
 * The authorization context of a capability- or relationship-gated research
 * route (ethics, results, examiners, defences, receipts, supervisors,
 * review-state, supervision-capacity, publications): refused while
 * impersonating, otherwise the immutable university context.
 */
export function researchAuthorityContext(
  req: RoleScopedRequest,
): UniversityAuthorizationContext {
  refuseResearchImpersonation(req, 'research_route');
  return universityAuthorizationContext(req);
}
