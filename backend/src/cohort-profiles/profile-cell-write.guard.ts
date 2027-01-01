import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { dutyRuleActorOf } from '../auth/duty-conflicts/duty-rules-http.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  PROFILE_CELL_OPERATOR_AUTHORITY,
  type CohortProfileLifecycleAuthorityPort,
  type ProfileCellOperatorAuthority,
} from './cohort-profile-lifecycle.port';
import { profileCellCheck } from './profile-cell-check.helper';

/** FR-010: the live read a stored answer passes before it can be returned. */
@Injectable()
export class ProfileCellWriteGuard implements CanActivate {
  constructor(
    @Inject(COHORT_PROFILE_LIFECYCLE_AUTHORITY)
    private readonly authority: CohortProfileLifecycleAuthorityPort,
    @Inject(PROFILE_CELL_OPERATOR_AUTHORITY)
    private readonly operator: ProfileCellOperatorAuthority,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    requestGrantPrincipalId(req);
    const action = context.getHandler().name;
    if (action !== 'draft' && action !== 'publish') return false;
    await profileCellCheck(
      this.authority,
      this.operator,
      dutyRuleActorOf(req),
      req as unknown as Request,
      action,
    )();
    return true;
  }
}
