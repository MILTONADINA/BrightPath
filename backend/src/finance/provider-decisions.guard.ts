import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
export async function providerAccess(
  req: AuthenticatedRequest,
  tx: Prisma.TransactionClient,
) {
  const actor = requestGrantPrincipalId(req);
  const tenant_id = requestTenantId(req);
  const snapshot = requireRequestSnapshot(req);
  const organization_id = snapshot.leafSchoolId;
  if (
    !organization_id ||
    snapshot.tenantId !== tenant_id ||
    snapshot.subjectId !== actor ||
    !snapshot.mfa.sessionProven
  )
    throw new ForbiddenException();
  const holds = (action: string) =>
    holdsCapability(
      tenant_id,
      organization_id,
      `finance.governance.provider.${action}`,
      actor,
      new Date(),
      tx,
      snapshot.mfa.sessionProven,
    );
  const can_draft = await holds('draft');
  const can_publish = await holds('publish');
  if (!can_draft && !can_publish) throw new ForbiddenException();
  return {
    actor,
    scope: { tenant_id, organization_id },
    can_draft,
    can_publish,
  };
}

type Duty = 'list' | 'draft' | 'publish';
const key = 'finance.provider.decision.duty';
export const ProviderDuty = (duty: Duty) => SetMetadata(key, duty);

@Injectable()
export class ProviderDecisionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: PrismaService,
  ) {}
  async canActivate(context: ExecutionContext) {
    const duty = this.reflector.get<Duty>(key, context.getHandler());
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const access = await providerAccess(req, this.db);
    if (
      duty === 'list' ||
      (duty === 'draft' && access.can_draft) ||
      (duty === 'publish' && access.can_publish)
    )
      return true;
    throw new ForbiddenException();
  }
}
