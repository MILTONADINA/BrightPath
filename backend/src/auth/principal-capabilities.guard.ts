import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PRINCIPAL_DISABLED_OPERATIONS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { type AuthenticatedRequest } from './authenticated-request.interface';
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';
import { createPrismaGrantStore } from './principal-grant.store';

/**
 * Route-level metadata for FEATURE-30 routes. A route without it is refused
 * (FR-005). `scope` names where the school comes from: `body`/`query` are
 * checked here; `service` routes authorize against the target row inside the
 * service; `self` routes act only on the caller's own authority.
 */
export const PRINCIPAL_OPERATION_KEY = 'principal-capabilities:operation';

export interface PrincipalOperationSpec {
  operationId: string;
  scope: 'body' | 'query' | 'service' | 'self';
}

export const PrincipalOperation = (
  operationId: string,
  scope: PrincipalOperationSpec['scope'],
) => SetMetadata(PRINCIPAL_OPERATION_KEY, { operationId, scope });

/** The caller as the policy sees it: identity and step-up freshness, no roles. */
export interface PrincipalActor {
  tenantId: string;
  principalId: string;
  impersonated: boolean;
  mfaVerified: boolean;
}

export type PrincipalActorRequest = AuthenticatedRequest & {
  principalActor?: PrincipalActor;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
};

const ACCESS_DENIED = { code: ErrorCode.ACCESS_AUTHORITY_DENIED };

@Injectable()
export class PrincipalCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(PrincipalCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const spec = this.reflector.getAllAndOverride<
      PrincipalOperationSpec | undefined
    >(PRINCIPAL_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (!spec || !PRINCIPAL_OPERATION_METADATA[spec.operationId]) {
      this.logger.warn('access denied: operation metadata missing');
      throw new ForbiddenException(ACCESS_DENIED);
    }
    if (PRINCIPAL_DISABLED_OPERATIONS.has(spec.operationId)) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'Operation not enabled',
      );
    }
    const req = context.switchToHttp().getRequest<PrincipalActorRequest>();
    const tenantId = req.user?.tenant_id;
    const principalId = req.user?.sub;
    if (!tenantId || !principalId) throw new ForbiddenException(ACCESS_DENIED);
    const sessionId = req.user?.sessionId;
    const proof = sessionId
      ? await findRecentSessionReauthProof(this.prisma, {
          tenantId,
          userId: principalId,
          sessionId,
        })
      : null;
    const actor: PrincipalActor = {
      tenantId,
      principalId,
      impersonated: Boolean(
        req.user?.actorSub || req.user?.impersonationSessionId,
      ),
      mfaVerified: proof !== null,
    };
    req.principalActor = actor;
    if (spec.scope === 'self' || spec.scope === 'service') return true;
    const source = spec.scope === 'body' ? req.body : req.query;
    const organizationId =
      typeof source?.organization_id === 'string'
        ? source.organization_id
        : null;
    const decision = await evaluatePrincipalAuthority(
      createPrismaGrantStore(this.prisma),
      {
        tenantId,
        principalId,
        organizationId,
        operationId: spec.operationId,
        at: new Date(),
        context: { path: 'request', mfaVerified: actor.mfaVerified },
      },
    );
    if (!decision.allowed) {
      this.logger.warn(`access denied: ${spec.operationId} ${decision.reason}`);
      throw new ForbiddenException(ACCESS_DENIED);
    }
    return true;
  }
}

/** Reads the actor the guard attached; a route without the guard cannot reach a service. */
export function principalActorOf(req: PrincipalActorRequest): PrincipalActor {
  if (!req.principalActor) throw new ForbiddenException(ACCESS_DENIED);
  return req.principalActor;
}
