/**
 * Feature 30 FR-101: the route form of the platform operator identity, for the
 * security configuration routes of feature 33. It refuses a support session, a
 * tenant principal and anyone who is not a rostered operator with a live grant,
 * in every runtime. Only a write records the roster order (FR-056).
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  type FactoryProvider,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  PLATFORM_OPERATORS,
  type PlatformOperatorPort,
} from '../common/security-content/governed-record.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { platformOperatorIdentity } from './platform-operator-execution.helper';

@Injectable()
export class PlatformOperatorIdentityGuard implements CanActivate {
  constructor(
    private readonly modules: ModuleRef,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest & { method: string }>();
    const personId = requestGrantPrincipalId(req);
    const records = !['GET', 'HEAD'].includes(req.method);
    const identity = platformOperatorIdentity(this.modules, this.prisma);
    if (req.user.tenant_id != null || !(await identity(personId, records)))
      throw new ForbiddenException('Platform operator authority required');
    return true;
  }
}

/**
 * The drafting and approval port of feature 33: a rostered operator with a live
 * grant. The service refuses the drafter as approver. The route guard above has
 * already recorded the roster order for a write, so this read records nothing.
 */
export const PLATFORM_OPERATOR_PORT_PROVIDER: FactoryProvider<PlatformOperatorPort> =
  {
    provide: PLATFORM_OPERATORS,
    inject: [ModuleRef, PrismaService],
    useFactory: (modules: ModuleRef, prisma: PrismaService) => {
      const identity = platformOperatorIdentity(modules, prisma);
      const admits = (personId: string) => identity(personId, false);
      return {
        mayDraft: (_family, personId) => admits(personId),
        mayApprove: (_family, personId) => admits(personId),
      };
    },
  };
