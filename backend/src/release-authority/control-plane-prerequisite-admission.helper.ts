/** Amendment 4 §§6–7: authenticated, exact-route prerequisite admission. */
import {
  HttpException,
  Inject,
  Injectable,
  type ExecutionContext,
} from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { BffIntakeGate } from '../auth/bff-intake.gate';
import type { BffWebSessionRuntime } from '../auth/bff-web-session.runtime';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.token';
import type { WebCeremoniesRuntime } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { resolveCeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import {
  platformOperatorAuthorityRead,
  liveReleaseOwnerGrantRead,
} from '../auth/role-grants/role-grant.resolver';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { adoptCarriedSnapshot } from '../auth/request-authorization-snapshot.helper';
import { writeControlAudit } from '../cohort-profiles/control-plane-audit.helper';
import { firstSchoolOrRecordedRecovery } from '../domain-persistence/tenant-provisioning-elevation.helper';
import { assertProvisioningOperator } from '../domain-persistence/tenant-provisioning-operator.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CONTROL_PLANE_PREREQUISITE_ROUTES } from './boot-policy-v2.helper';
import { prerequisiteBinding } from './control-plane-prerequisite-binding.helper';
import {
  beginPendingElevation,
  pendingElevation,
} from './control-plane-pending-elevation.helper';
import { isPlainObject } from './release-authority-canonical.helper';
import { controlBootAdmission } from './control-plane-boot-admission.helper';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
  type ReleaseAuthorityAdmission,
} from './release-authority-gate.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { controlPlaneOperation } from './control-plane-execution.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { COHORT_CHANGE_OPERATION } from './boot-policy-v4.helper';

const admittedPrerequisites = new WeakMap<object, string>();

export function prerequisiteRoute(operationId: string | null): string | null {
  const route = CONTROL_PLANE_PREREQUISITE_ROUTES.find(
    ([method, path]) => operationId === `backend:${method} ${path}`,
  );
  return route ? `control-plane-prerequisite:${route[0]} ${route[1]}` : null;
}

@Injectable()
export class ControlPlanePrerequisiteAdmission {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(RELEASE_AUTHORITY_BOOT)
    private readonly boot: ReleaseAuthorityBootSource,
    private readonly store: ReleaseAuthorityStore,
    private readonly moduleRef: ModuleRef,
  ) {}

  async admitRestricted(
    context: ExecutionContext,
    operationId: string | null,
  ): Promise<boolean> {
    const control = prerequisiteRoute(operationId);
    if (!control || !operationId) return false;
    // V4-only bound elevations must never fall through to a product profile.
    const body: unknown = context
      .switchToHttp()
      .getRequest<{ body?: unknown }>().body;
    if (
      operationId === 'backend:POST /api/v1/auth/web-session/elevate' &&
      isPlainObject(body) &&
      (body.bound_operation === COHORT_CHANGE_OPERATION ||
        body.bound_operation ===
          'identity.platform_administrator.invitation_issue')
    ) {
      const installed = verifyInstalledBootPolicy(
        this.boot.policy_bytes,
        this.boot.anchor_digest,
        this.boot.observation,
      );
      if (
        !installed.ok ||
        !prerequisiteBinding(body, installed.policy.schema)
      ) {
        await this.audit(operationId, 'BOOT_AUTHORITY_REFUSED');
        throw releaseAuthorityUnavailable();
      }
    }
    if (
      operationId === 'backend:POST /api/v1/auth/web-session/elevate' &&
      !prerequisiteBinding(
        context.switchToHttp().getRequest<{ body?: unknown }>().body,
      )
    ) {
      await this.audit(operationId, 'PROFILE_REQUIRED');
      return false;
    }
    const admission = await controlBootAdmission(
      this.boot,
      this.store,
      operationId,
      control,
    ).catch(async (error: unknown) => {
      // A failed boot-authority read is a refusal too: audit it, then propagate unchanged.
      await this.audit(operationId, 'BOOT_AUTHORITY_REFUSED');
      throw error;
    });
    if (!admission) {
      await this.audit(operationId, 'BOOT_AUTHORITY_REFUSED');
      return false;
    }
    if (!(await this.admit(context, operationId))) return false;
    const request = context.switchToHttp().getRequest<{
      [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
    }>();
    request[RELEASE_AUTHORITY_ADMISSION] = admission;
    admittedPrerequisites.set(request, operationId);
    return true;
  }

  async completeAdmission(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<object>();
    const operationId = admittedPrerequisites.get(request);
    if (!operationId) return false;
    if (!(await this.admitRestricted(context, operationId)))
      throw releaseAuthorityUnavailable();
    return true;
  }

  /** The operation label approved at issuance is immutable for this completed proof. */
  async acceptsOperation(
    context: ExecutionContext,
    operationId: string,
  ): Promise<boolean> {
    const operation = controlPlaneOperation(operationId);
    if (!operation) return false;
    const runtime = this.moduleRef.get<WebCeremoniesRuntime | null>(
      WEB_CEREMONIES_RUNTIME,
      { strict: false },
    );
    if (!runtime) return false;
    const ctx = await resolveCeremonyContext(
      runtime.context,
      context.switchToHttp().getRequest<Request>(),
    );
    const bound = await pendingElevation(this.prisma, ctx, true);
    if (!bound || bound.operation !== operation) return false;
    const elevation = await this.prisma.session_elevations.findFirst({
      where: {
        tenant_id: null,
        user_id: ctx.userId,
        session_id: ctx.sessionId,
        session_generation: ctx.generation,
        purpose: bound.purpose,
        bound_idempotency_key: bound.idempotencyKey,
        bound_evidence_digest: bound.evidenceDigest,
      },
      select: { id: true },
    });
    return elevation !== null;
  }

  async audit(
    operationId: string,
    outcome: string,
    actorId: string | null = null,
  ): Promise<void> {
    await writeControlAudit(this.prisma, {
      action: 'release.control.prerequisite',
      resource_type: 'control_plane_prerequisite',
      resource_id: null,
      actor_id: actorId,
      outcome_code: outcome,
      details: { route: operationId },
    });
  }

  /** Normal BFF intake, including live session validation, Origin, CSRF and credential ambiguity. */
  async admit(
    context: ExecutionContext,
    operationId: string,
  ): Promise<boolean> {
    let actor: string | null = null;
    let outcome = 'PREREQUISITE_REFUSED';
    try {
      const bff = this.moduleRef.get<BffWebSessionRuntime | null>(
        BFF_WEB_SESSION_RUNTIME,
        { strict: false },
      );
      const ceremonies = this.moduleRef.get<WebCeremoniesRuntime | null>(
        WEB_CEREMONIES_RUNTIME,
        { strict: false },
      );
      if (!bff || !ceremonies) return false;
      await new BffIntakeGate(new Reflector(), bff).canActivate(context);
      const request = context.switchToHttp().getRequest<Request>();
      const ctx = await resolveCeremonyContext(ceremonies.context, request);
      actor = ctx.userId;
      const snapshot = readSnapshot(request) ?? adoptCarriedSnapshot(request);
      if (
        ctx.tenantId !== null ||
        !snapshot?.userActive ||
        snapshot.revoked ||
        snapshot.tenantId !== null ||
        snapshot.leafSchoolId !== null
      )
        return false;
      const body: unknown = request.body;
      const elevating =
        operationId === 'backend:POST /api/v1/auth/web-session/elevate';
      const pending = elevating
        ? null
        : await pendingElevation(this.prisma, ctx);
      const installed = verifyInstalledBootPolicy(
        this.boot.policy_bytes,
        this.boot.anchor_digest,
        this.boot.observation,
      );
      if (!installed.ok) return false;
      const binding = elevating
        ? prerequisiteBinding(body, installed.policy.schema)
        : pending;
      if (
        !binding ||
        !isPlainObject(body) ||
        typeof body.factor_ref !== 'string'
      )
        return false;
      if (!elevating && (!pending || body.factor_ref !== pending.factorRef))
        return false;
      if (
        !prerequisiteBinding(
          {
            bound_operation: binding.operation,
            purpose: binding.purpose,
            idempotency_key: binding.idempotencyKey,
            evidence_digest: binding.evidenceDigest,
          },
          installed.policy.schema,
        )
      )
        return false;
      const now = new Date();
      const operator = await platformOperatorAuthorityRead(this.prisma, {
        principalId: ctx.userId,
        now,
      });
      if (!operator.complete || operator.rows.length === 0) return false;
      if (binding.purpose === 'PLATFORM_RELEASE_CONTROL') {
        const owner = await liveReleaseOwnerGrantRead(this.prisma, {
          principalId: ctx.userId,
          now,
        });
        if (!owner.complete || owner.rows.length === 0) return false;
      } else {
        await assertProvisioningOperator(this.prisma, ctx.userId, now);
        if (
          binding.purpose === 'PLATFORM_TENANT_LIFECYCLE' &&
          !(await firstSchoolOrRecordedRecovery(
            this.prisma,
            ctx.userId,
            binding,
          ))
        )
          return false;
      }
      const factors = await new MfaBindingStore(this.prisma).active(ctx.userId);
      if (!factors.some((factor) => factor.id === body.factor_ref))
        return false;
      if (elevating)
        await beginPendingElevation(this.prisma, ctx, binding, body.factor_ref);
      outcome = 'ADMITTED';
      return true;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      return false;
    } finally {
      // A failed write refuses admission; audit is never best effort.
      await this.audit(operationId, outcome, actor);
    }
  }
}
