import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { LOCALE_POLICY_OPERATION_KEY } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import {
  localePolicyOperation,
  type LocalePolicyOperationId,
} from './locale-policy-operations.catalogue';
import type { LocalePolicyRequest } from './locale-policy-request';

/**
 * FR-001: authority is the operation's catalogue capability held in a school of
 * the caller's tenant; no role label is read. The scope the handler then queries
 * is exactly the set of schools where the capability is held, so a grant in one
 * school never reaches a sibling. With no grant source (OWNER-GRANT-001) the set
 * is empty and the route is refused. The denial log carries no identifier.
 */
@Injectable()
export class LocalePolicyCapabilityGuard implements CanActivate {
  private readonly logger = new Logger('LocalePolicyCapability');

  constructor(
    private readonly reflector: Reflector,
    private readonly capability: LocalePolicyCapabilityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const id = this.reflector.getAllAndOverride<
      LocalePolicyOperationId | undefined
    >(LOCALE_POLICY_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    const req = context.switchToHttp().getRequest<LocalePolicyRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const needed = id ? localePolicyOperation(id).capability : null;
    const schools = needed
      ? await this.capability.organizationsWith(tenantId, actorId, needed)
      : [];
    if (schools.length === 0) {
      this.logger.warn(`capability_denied op=${id ?? 'undeclared'}`);
      throw new ForbiddenException(
        'The capability for this operation is required.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
