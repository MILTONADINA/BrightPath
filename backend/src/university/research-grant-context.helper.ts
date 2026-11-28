import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  universityAuthorizationContext,
  type UniversityAuthorizationContext,
} from './university-authorization-context.helper';

const logger = new Logger('ResearchGrantContext');

/**
 * Feature 77 FR-024 / feature 05 FR-016: the authorization context of a research
 * data grant route. An impersonated request is refused before any read: `sub`
 * is then the impersonated user, so reading capability or purpose grants by it
 * would lend that user's research.grant.issue or data access to the
 * impersonator. The denial is logged as a reason counter only (rule 8).
 */
export function researchGrantContext(
  req: RoleScopedRequest,
): UniversityAuthorizationContext {
  if (isImpersonatedRequest(req)) {
    logger.warn('research_grant_denied_total{reason=impersonated}');
    throw new DomainException(
      ErrorCode.AUTH_IMPERSONATION_DENIED,
      'Research data grants are not available while impersonating',
    );
  }
  return universityAuthorizationContext(req);
}
