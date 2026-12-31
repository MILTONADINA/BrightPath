import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { requestGrantPrincipalId } from '../common/request-identity';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/** FR-008b: after the live grant, require the duty that uses the choice. */
@Injectable()
export class OperatorPickerGuard implements CanActivate {
  constructor(private readonly sources: AuthoritySourceResolver) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const personId = requestGrantPrincipalId(req);
    if (await this.sources.holdsForCaller(personId, 'saas.suspend'))
      return true;
    // Trial operators need the tenant list, never subscription details.
    if (!req.params || 'tenantId' in req.params) return false;
    return (
      (await this.sources.holdsForCaller(personId, 'saas.trial.start')) ||
      this.sources.operatorAtEffect(
        personId,
        'identity.platform_administrator.invitation_manage',
      )
    );
  }
}
