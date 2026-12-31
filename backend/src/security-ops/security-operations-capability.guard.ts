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
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { SecuritySchoolUser } from './security-school-selection.guard';

export const SECURITY_CAPABILITY_KEY = 'security-ops:capability';
export const SECURITY_CAPABILITY_GRANTS = 'SECURITY_CAPABILITY_GRANTS';

/**
 * Declares the capability a feature-33 operation needs (FR-007); when more than
 * one is listed, holding any one of them suffices. A role label never does.
 */
export const RequireSecurityCapability = (
  ...capabilities: [
    SecurityOperationsCapability,
    ...SecurityOperationsCapability[],
  ]
) => SetMetadata(SECURITY_CAPABILITY_KEY, capabilities);

/**
 * Where granted capabilities come from (OWNER-GRANT-001): the stored named
 * school grants. A module that binds no source refuses every gated operation.
 */
export interface SecurityCapabilityGrantSource {
  grantedCapabilities(
    tenantId: string,
    actorUserId: string,
    secondFactorVerified?: boolean,
    chosenSchoolId?: string,
  ): Promise<readonly SecurityOperationsCapability[]>;
  /** The one school those capabilities are held at, when the source has one. */
  grantSchool?(
    tenantId: string,
    actorUserId: string,
    chosenSchoolId?: string,
  ): Promise<string | null>;
}

/** Request shape after the guard: the granted set, for per-record checks. */
export type SecurityCapabilityRequest = Request & {
  securityCapabilities?: readonly SecurityOperationsCapability[];
  /** Set by RolesGuard where it runs; this guard only ever narrows it. */
  organizationScope?: ActorOrganizationScope;
};

/**
 * Deny-by-default capability gate for security operations. With no grant
 * source bound, or a principal without tenant and subject, it refuses. A
 * denial is logged by capability name only - never caller, tenant or payload.
 */
@Injectable()
export class SecurityOperationsCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(SecurityOperationsCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(SECURITY_CAPABILITY_GRANTS)
    private readonly grants?: SecurityCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<
      readonly SecurityOperationsCapability[] | undefined
    >(SECURITY_CAPABILITY_KEY, context.getHandler());
    if (!required || required.length === 0) return true;
    const request = context
      .switchToHttp()
      .getRequest<SecurityCapabilityRequest>();
    request.securityCapabilities = await assertSecurityCapabilityGranted(
      this.grants,
      request.user?.tenant_id,
      // Grants are never read for an impersonated subject.
      isImpersonatedRequest(request) ? undefined : request.user?.sub,
      required,
      this.logger,
      secondFactorProven(request),
      chosenSchool(request),
    );
    await this.narrowToGrantSchool(request);
    return true;
  }

  /** A grant at one school never reaches the records of another. */
  private async narrowToGrantSchool(
    request: SecurityCapabilityRequest,
  ): Promise<void> {
    const scope = request.organizationScope;
    const { tenant_id: tenantId, sub } = request.user ?? {};
    if (!scope || !this.grants?.grantSchool || !tenantId || !sub) return;
    const school = await this.grants.grantSchool(
      tenantId,
      sub,
      chosenSchool(request),
    );
    request.organizationScope = {
      tenantWide: false,
      organizationIds:
        school && (scope.tenantWide || scope.organizationIds.includes(school))
          ? [school]
          : [],
    };
  }
}

const chosenSchool = (request: Request): string | undefined =>
  (request.user as SecuritySchoolUser | undefined)?.securitySchoolId;

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(request: SecurityCapabilityRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === request.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * The guard's decision as a function, so a path that reaches the same record
 * without this guard (the offline sync of `security_rounds`) is admitted by
 * exactly the same rule: the bound grant source must grant one of `required`
 * to this principal in this tenant; no source, no principal or no grant
 * refuses (SECURITY.CAPABILITY.REQUIRED, 403). Returns the granted set.
 */
export async function assertSecurityCapabilityGranted(
  grants: SecurityCapabilityGrantSource | undefined,
  tenantId: string | null | undefined,
  actorId: string | null | undefined,
  required: readonly SecurityOperationsCapability[],
  logger: Pick<Logger, 'warn'> = new Logger(
    SecurityOperationsCapabilityGuard.name,
  ),
  secondFactorVerified = false,
  chosenSchoolId?: string,
): Promise<readonly SecurityOperationsCapability[]> {
  const granted =
    grants && tenantId && actorId
      ? await grants.grantedCapabilities(
          tenantId,
          actorId,
          secondFactorVerified,
          chosenSchoolId,
        )
      : [];
  if (required.some((capability) => granted.includes(capability))) {
    return granted;
  }
  logger.warn(`Security operations capability denied: ${required.join('|')}`);
  throw new DomainException(
    ErrorCode.SECURITY_CAPABILITY_REQUIRED,
    'A security operations capability grant is required for this operation',
    { capability: required.join('|') },
  );
}
