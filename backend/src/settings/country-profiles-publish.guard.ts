import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { DomainException, ErrorCode } from '../common/errors';
import { requestGrantPrincipalId } from '../common/request-identity';
import { isCatalogueOperator } from './country-profiles.helper';

/** True only when this session's one snapshot proved a second factor. */
export function sessionProven(req: Request): boolean {
  try {
    const snapshot = requireRequestSnapshot(req as never);
    const { user } = req as { user?: { sub?: string } };
    return (
      snapshot.subjectId === user?.sub && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * The platform publish duty: the real actor (never a support session) on the
 * signed roster with a live operator grant, with a proven second factor.
 */
@Injectable()
export class CountryProfilePublishGuard implements CanActivate {
  constructor(private readonly sources: AuthoritySourceResolver) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const actor = requestGrantPrincipalId(request as never);
    if (!(await isCatalogueOperator(this.sources, actor))) {
      throw new DomainException(
        ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED,
        'You do not have permission to do this.',
      );
    }
    if (!sessionProven(request)) {
      throw new DomainException(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'A second factor is required for this action',
      );
    }
    return true;
  }
}
