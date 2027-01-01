import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  CONTROL_PLANE_AUTHORITY,
  type ControlPlaneAuthorityPort,
} from './locale-policy-authority.ports';
import { LifecycleRefusalException } from './locale-policy-lifecycle.refusal';

/**
 * Feature 24 JP-2 (PROVISIONAL): the roster duty of the route, read on every
 * request and before any stored answer is replayed. The service reads it again
 * in the writing transaction (LC-009). A support or tenant session is refused.
 */
@Injectable()
export class LocalePolicyJurisdictionDutyGuard implements CanActivate {
  constructor(
    @Inject(CONTROL_PLANE_AUTHORITY)
    private readonly authority: ControlPlaneAuthorityPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const actor = requestGrantPrincipalId(request);
    const action = context.getHandler().name;
    const drafts = () =>
      this.authority.mayDraft('jurisdiction_profiles', actor);
    const publishes = () =>
      this.authority.mayApprove('jurisdiction_profiles', actor);
    const held =
      request.user.tenant_id == null &&
      (action === 'draft'
        ? await drafts()
        : action === 'publish'
          ? await publishes()
          : (await drafts()) || (await publishes()));
    if (!held)
      throw new LifecycleRefusalException('LOCALE.CONTROL.NOT_AUTHORIZED');
    return true;
  }
}
