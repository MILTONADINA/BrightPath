import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { requestGrantPrincipalId } from '../common/request-identity';

/**
 * Feature 55 AC-J056-3: the platform performance duty. The signed roster entry
 * naming it plus the live platform operator grant, read on every request; a
 * support session is refused before either is read.
 */
@Injectable()
export class PlatformPerformanceDutyGuard implements CanActivate {
  constructor(private readonly sources: AuthoritySourceResolver) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const held = await this.sources.holdsForCaller(
      requestGrantPrincipalId(request),
      'ops.platform_performance.read',
    );
    if (!held)
      throw new ForbiddenException('Platform operator authority required');
    return true;
  }
}
