import {
  Inject,
  Injectable,
  Optional,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Request } from 'express';
import {
  TENANT_PROVISION_OPERATION,
  admittedBeyondBaseline,
} from '../release-authority/signed-profile-opens.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
import { resolveCeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertProvisioningOperator } from './tenant-provisioning-operator.helper';
import {
  assertProvisioningElevation,
  firstSchoolOrRecordedRecovery,
  provisioningBinding,
  type ProvisioningElevationUse,
} from './tenant-provisioning-elevation.helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { writeControlAudit } from '../cohort-profiles/control-plane-audit.helper';

const uses = new WeakMap<object, ProvisioningElevationUse>();
export const provisioningElevationUse = (request: object) => uses.get(request);

/**
 * Amendment 4 OD-RUNTIME-5 / point 7: first-school provisioning invokes its
 * own platform lifecycle purpose, never a release-control or tenant purpose.
 * This is an additional refusal boundary, not boot or profile authority.
 * The route still needs the signed release authority gate before this guard.
 */
@Injectable()
export class TenantProvisioningStepUpGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
    @Optional()
    @Inject(ModuleRef)
    private readonly moduleRef: Pick<ModuleRef, 'get'> | null = null,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    try {
      await this.authorize(request, context);
    } catch (error) {
      await this.audit(null, 'REFUSED');
      throw error;
    }
    await this.audit(uses.get(request)?.userId ?? null, 'ADMITTED');
    return true;
  }

  private audit(actor: string | null, outcome: string): Promise<void> {
    return writeControlAudit(this.prisma, {
      action: 'release.control.ingress',
      resource_type: 'platform.tenant.provision',
      resource_id: null,
      actor_id: actor,
      outcome_code: outcome,
    });
  }

  private async authorize(
    request: Request,
    context: ExecutionContext,
  ): Promise<void> {
    if (!this.runtime) throw elevationRequired();
    const principal = await resolveCeremonyContext(
      this.runtime.context,
      request,
    ).catch(() => {
      throw elevationRequired();
    });
    if (principal.tenantId !== null) throw elevationRequired();
    await assertProvisioningOperator(this.prisma, principal.userId, new Date());
    if (
      !request.body ||
      typeof request.body !== 'object' ||
      Array.isArray(request.body)
    )
      throw elevationRequired();
    const use = { userId: principal.userId, sessionId: principal.sessionId };
    const dto = request.body as DomainPersistenceProvisionTenantDto;
    await assertProvisioningElevation(this.prisma, use, dto);
    // Point 10: admitted by more than the boot baseline (the ENABLED signed
    // profile, or a development/test runtime) lifts point 7's first-school
    // condition; the bound step-up above is required either way.
    const beyondBaseline = await admittedBeyondBaseline(
      this.moduleRef,
      TENANT_PROVISION_OPERATION,
      context,
    );
    if (
      !beyondBaseline &&
      !(await firstSchoolOrRecordedRecovery(
        this.prisma,
        use.userId,
        provisioningBinding(dto),
      ))
    )
      throw elevationRequired();
    uses.set(request, beyondBaseline ? { ...use, beyondBaseline } : use);
  }
}
