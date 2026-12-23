import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

type PathSchoolRequest = {
  params: Record<string, string | undefined>;
  organizationScope?: ActorOrganizationScope;
};

/**
 * feature-30 FR-039: a release manifest is matched against the school of the
 * session, while these routes act on the school in the path. This records the
 * path school as the only one the request acts in, so the release fence refuses
 * a request whose session school is another one. It narrows and never admits:
 * whether the caller may act there is still decided by the service.
 */
@Injectable()
export class ApproverPathSchoolGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<PathSchoolRequest>();
    const school = request.params.organizationId;
    request.organizationScope = {
      tenantWide: false,
      organizationIds: school ? [canonicalSchoolId(school)] : [],
    };
    return true;
  }
}
