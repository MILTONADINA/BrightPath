import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_CAPABILITY,
  ICT_GRANT_SOURCE,
  type IctGrantSource,
  resolveIctCapabilityScope,
} from '../../common/capabilities/ict-support.capabilities';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { isImpersonatedRequest } from '../../common/request-identity';

/**
 * Feature 20 Data Ownership "Capability separation": the capabilities that
 * gate the service-inventory and integration-administration routes. Each route
 * declares exactly one; only a grant row naming EXACTLY that capability counts
 * (g1 resolver). The integration triple is not in the helpdesk set, so a
 * helpdesk-only principal (`ict.ticket.*`, `ict.inventory.*`, even
 * `ict.service.*`) is refused on every integration route
 * (BP-ICT-INTEGRATION-ADMIN-AC-001).
 */
export const ICT_ADMIN_CAPABILITIES = [
  ICT_CAPABILITY.SERVICE_READ,
  ICT_CAPABILITY.SERVICE_WRITE,
  ICT_CAPABILITY.INTEGRATION_PROPOSE,
  ICT_CAPABILITY.INTEGRATION_REVIEW,
  ICT_CAPABILITY.INTEGRATION_APPLY,
] as const;
export type IctAdminCapability = (typeof ICT_ADMIN_CAPABILITIES)[number];

export const ICT_ADMIN_CAPABILITY_KEY = 'ict-admin:capability';

/** Declares the single capability an ICT service/integration route needs. */
export const RequireIctAdminCapability = (capability: IctAdminCapability) =>
  SetMetadata(ICT_ADMIN_CAPABILITY_KEY, capability);

/** Server-resolved scope every query of these routes predicates. */
export interface IctAdminScope {
  tenantId: string;
  actorId: string;
  capability: IctAdminCapability;
  organizationIds: string[];
}

export interface IctAdminScopedRequest extends Request {
  user?: Express.User & { tenant_id?: string; sub?: string };
  ictAdminScope?: IctAdminScope;
}

export function ictCapabilityDenied(): DomainException {
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation requires a separately granted ICT capability.',
  );
}

/**
 * Authorizes by an exact capability at explicit leaves; never by a role label,
 * rank or wildcard. An undeclared capability, a helpdesk-only grant set, the
 * deny-all grant source (OWNER-GRANT-001 undecided) or no grant at any leaf
 * all refuse with one response. The denial log names the capability only:
 * no actor, tenant, resource id or payload.
 */
@Injectable()
export class IctAdminCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(IctAdminCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(ICT_GRANT_SOURCE)
    private readonly grants: IctGrantSource = DENY_ALL_ICT_GRANT_SOURCE,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<string | undefined>(
      ICT_ADMIN_CAPABILITY_KEY,
      context.getHandler(),
    );
    const request = context.switchToHttp().getRequest<IctAdminScopedRequest>();
    const tenantId = request.user?.tenant_id;
    const actorId = request.user?.sub;
    const capability = isIctAdminCapability(required) ? required : undefined;
    // An impersonated session holds no grant authority: refused before a read.
    if (capability && tenantId && actorId && !isImpersonatedRequest(request)) {
      const source = this.grants ?? DENY_ALL_ICT_GRANT_SOURCE;
      const scope = resolveIctCapabilityScope(
        await source.listGrants(
          tenantId,
          actorId,
          secondFactorProven(request, actorId),
        ),
        capability,
      );
      // OPEN (notes.md): a tenant-wide grant alone does not open these admin
      // routes; only explicit leaf grants do (deny-by-default).
      if (scope.organizationIds.length > 0) {
        request.ictAdminScope = {
          tenantId,
          actorId,
          capability,
          organizationIds: [...scope.organizationIds],
        };
        return true;
      }
    }
    this.logger.warn(
      `ict_admin_capability_denied_total{capability=${capability ?? 'undeclared'}}`,
    );
    throw ictCapabilityDenied();
  }
}

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(
  request: IctAdminScopedRequest,
  actorId: string,
): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === actorId && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

export function isIctAdminCapability(
  value: unknown,
): value is IctAdminCapability {
  return (
    typeof value === 'string' &&
    (ICT_ADMIN_CAPABILITIES as readonly string[]).includes(value)
  );
}

/** The scope the guard attached; absent or empty means refuse. */
export function requireIctAdminScope(
  request: IctAdminScopedRequest,
): IctAdminScope {
  const scope = request.ictAdminScope;
  if (!scope || scope.organizationIds.length === 0) {
    throw ictCapabilityDenied();
  }
  return scope;
}
