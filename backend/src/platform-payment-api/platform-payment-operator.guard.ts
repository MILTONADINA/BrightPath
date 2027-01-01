import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import type { PlatformPaymentOperatorDuty } from '../common/capabilities/platform-payment.capabilities';
import { requestGrantPrincipalId } from '../common/request-identity';

const DUTY = 'platformPaymentOperatorDuty';

export const PlatformPaymentDuty = (duty: PlatformPaymentOperatorDuty) =>
  SetMetadata(DUTY, duty);

/**
 * Feature 93 H-5 (PROVISIONAL): the signed roster entry for the route's duty
 * and a live platform-operator grant, read on every request. No role label is
 * read. A route that declares no duty admits nobody.
 */
@Injectable()
export class PlatformPaymentOperatorGuard implements CanActivate {
  constructor(
    private readonly authority: AuthoritySourceResolver,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const refused = () =>
      new ForbiddenException('Platform operator authority required');
    if (!req.user?.sub) throw refused();
    const personId = requestGrantPrincipalId(req); // refuses support sessions
    const capability = this.reflector.getAllAndOverride<string>(DUTY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!capability) throw refused();
    const decision = await this.authority.decide({ capability, personId });
    if (!decision.granted) throw refused();
    return true;
  }
}
