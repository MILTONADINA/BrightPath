import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { LOCALE_POLICY_OPERATION_KEY } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import {
  localePolicyOperation,
  type LocalePolicyOperationId,
} from './locale-policy-operations.catalogue';
import type { LocalePolicyRequest } from './locale-policy-request';

/**
 * LG-5: the acts whose release entry cites a requirement the first-school role
 * catalogue already gives the school administrator. A read shares its operation
 * id with the list and by-id routes, which no release entry names, so only the
 * `inForce` handler is role-held.
 */
const LEVEL = 'BP-ACADEMIC-LEVEL-001';
const SUBJECT = 'BP-ACADEMIC-SUBJECT-001';
const ROLE_HELD: Partial<
  Record<LocalePolicyOperationId, { role: RoleCapability; handler?: string }>
> = {
  LOCALE_LEVEL_STRUCTURE_CREATE: { role: LEVEL },
  LOCALE_LEVEL_STRUCTURE_SUPERSEDE: { role: LEVEL },
  LOCALE_LEVEL_STRUCTURE_READ: { role: LEVEL, handler: 'inForce' },
  LOCALE_SUBJECT_CREATE: { role: SUBJECT },
  LOCALE_SUBJECT_SUPERSEDE: { role: SUBJECT },
  LOCALE_SUBJECT_ARCHIVE: { role: SUBJECT },
  LOCALE_SUBJECT_READ: { role: SUBJECT, handler: 'inForce' },
};

/**
 * FR-001: authority is the operation's catalogue capability held in a school of
 * the caller's tenant; no role label is read. The scope the handler then queries
 * is exactly the set of schools where the capability is held, so a grant in one
 * school never reaches a sibling; an empty set refuses the route. No session
 * second factor is passed here, so a grant that needs one answers step-up. The
 * denial log carries no identifier.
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
    // LG-4: the real person; an impersonated request is refused before any read.
    const actorId = requestGrantPrincipalId(req);
    const needed = id ? localePolicyOperation(id).capability : null;
    const act = id ? ROLE_HELD[id] : undefined;
    const roleHeld =
      act && (!act.handler || act.handler === context.getHandler().name)
        ? act.role
        : undefined;
    let schools: string[] = [];
    if (needed)
      schools = roleHeld
        ? await this.capability.organizationsWith(
            tenantId,
            actorId,
            needed,
            false,
            roleHeld,
          )
        : await this.capability.organizationsWith(tenantId, actorId, needed);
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
