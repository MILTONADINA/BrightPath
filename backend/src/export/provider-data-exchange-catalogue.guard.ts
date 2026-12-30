/** feature 74 FR-011/FR-013: admitted by a stored grant, never a role label.
 * A failing source read propagates, so it refuses. */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  NAMED_APPROVER,
  type NamedApproverPort,
} from '../approver-grants/named-approver.service';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

type CatalogueRequest = {
  user?: {
    sub?: string;
    tenant_id?: string | null;
    actorSub?: string;
    impersonationSessionId?: string;
  };
  params: Record<string, string | undefined>;
};

/** A tenant-less principal holding a live PLATFORM `platform_operator` grant. */
@Injectable()
export class ExchangePlatformCatalogueGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<CatalogueRequest>();
    const actorId = requestGrantPrincipalId(req);
    if (
      req.user?.tenant_id ||
      !(await holdsLivePlatformOperator(this.prisma, actorId))
    )
      throw new ForbiddenException('Not permitted');
    return true;
  }
}

/** A named `exchange.external_identifiers` approver of the path school. */
@Injectable()
export class ExchangeMappingApproverGuard implements CanActivate {
  constructor(
    @Inject(NAMED_APPROVER) private readonly approvers: NamedApproverPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<CatalogueRequest>();
    const named = await this.approvers.isNamedApprover(
      req.params.organizationId ?? '',
      'exchange.external_identifiers',
      requestGrantPrincipalId(req),
    );
    if (!named) throw new ForbiddenException('Not permitted');
    return true;
  }
}
