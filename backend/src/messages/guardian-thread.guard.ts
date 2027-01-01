import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { pausedEverywhere } from '../identity/guardian-hold-recipient.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Generic message history has no authoritative learner partition. Do not
 * infer safety from a title, continued participation or a sibling's link. */
@Injectable()
export class GuardianThreadGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    return !(await pausedEverywhere(
      this.prisma,
      requestTenantId(req),
      requestGrantPrincipalId(req),
    ));
  }
}
