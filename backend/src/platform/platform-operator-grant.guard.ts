import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { isImpersonatedRequest } from '../common/request-identity';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

const WRITE_DUTY = Symbol('operator-write-duty');
type WriteDuty = Parameters<AuthoritySourceResolver['operatorAtEffect']>[1];

/** Check the signed duty before an interceptor can answer a replay. The
 * domain still verifies separation and records the roster on a fresh write. */
export const OperatorWriteDuty = (duty: WriteDuty) =>
  SetMetadata(WRITE_DUTY, duty);

/** INV-AUTHZ-048's registered capability refusal, as RolesGuard answers it. */
const refusal = (message = 'Platform operator authority required') =>
  new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  });

/**
 * INV-AUTHZ-044: a platform control-plane route (tenant lifecycle) is
 * authorized by a LIVE platform-operator grant in the grant store, read on
 * every request, for a principal with no tenant. A role label
 * (`platform_admin`) alone never admits it.
 */
@Injectable()
export class PlatformOperatorGrantGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sources?: AuthoritySourceResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (isImpersonatedRequest(req))
      throw refusal('Not permitted while impersonating');
    if (!req.user?.sub || req.user.tenant_id) throw refusal();
    const principalId = req.user.sub;
    if (!(await holdsLivePlatformOperator(this.prisma, principalId)))
      throw refusal();
    const handler = context.getHandler?.();
    const duty =
      handler &&
      (Reflect.getMetadata(WRITE_DUTY, handler) as WriteDuty | undefined);
    if (
      duty &&
      !(await this.sources?.operatorAtEffect(
        principalId,
        duty,
        this.prisma,
        true,
      ))
    ) {
      throw refusal();
    }
    return true;
  }
}
