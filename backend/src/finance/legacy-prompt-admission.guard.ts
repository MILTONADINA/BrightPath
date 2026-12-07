import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiConflictResponse, ApiForbiddenResponse } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';
import {
  type LegacyPromptProvider,
  type LegacyPromptSource,
  UNRESOLVED_PROMPT_CONTEXT,
  admitLegacyPrompt,
  resolveInvoicePromptContext,
} from './legacy-prompt-admission.helper';
import { financeForbidden } from './finance-refusal';

export const LEGACY_PROMPT_ADMISSION_KEY = 'legacy_prompt_admission';

export interface LegacyPromptRoute {
  provider: LegacyPromptProvider;
  source: LegacyPromptSource;
}

/** Request field set once a prompt is admitted (decision id only, no payload). */
export interface PromptAdmittedRequest extends RoleScopedRequest {
  promptAdmissionDecisionId?: string;
}

/**
 * Mark an existing prompt route as its own admitted PROMPT operation for one
 * provider. Method-level guards run after the class-level SupabaseGuard and
 * RolesGuard, so tenant and organization scope are already verified here.
 */
export const AdmitLegacyPrompt = (
  provider: LegacyPromptProvider,
  source: LegacyPromptSource = 'invoice',
) =>
  applyDecorators(
    SetMetadata(LEGACY_PROMPT_ADMISSION_KEY, {
      provider,
      source,
    } satisfies LegacyPromptRoute),
    UseGuards(LegacyPromptAdmissionGuard),
    ApiForbiddenResponse({
      description:
        'PROVIDER.OPERATION.NOT_ADMITTED or PROVIDER.ACCOUNT.MISMATCH: no current exact PROMPT decision for this provider, account, environment, country, currency and school',
    }),
    ApiConflictResponse({
      description:
        'PROVIDER.AUTHORITY.STALE: the PROMPT decision is expired or revoked',
    }),
  );

/** Mobile-money add-on entitlement first, then exact PROMPT admission. */
export const MobileMoneyPrompt = (provider: LegacyPromptProvider) =>
  applyDecorators(RequireMobileMoney(), AdmitLegacyPrompt(provider));

/**
 * Deny-by-default PROMPT admission for the legacy initiation routes
 * (feature 75 FR-005, FR-006, US-75.3). Runs before the handler, so a denied
 * prompt never reaches the provider, the pending-payment reservation or the
 * idempotency store. An admitted prompt continues into the existing service,
 * whose post-send-timeout handling (unknown outcome retained, duplicate push
 * blocked) is unchanged.
 */
@Injectable()
export class LegacyPromptAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const route = this.reflector.get<LegacyPromptRoute | undefined>(
      LEGACY_PROMPT_ADMISSION_KEY,
      context.getHandler(),
    );
    // Only decorated handlers reach this guard; an undecorated one is a wiring
    // defect and must not silently pass.
    if (!route) throw financeForbidden('Prompt admission is not configured');
    const request = context.switchToHttp().getRequest<PromptAdmittedRequest>();
    const tenantId = request.tenantId ?? request.user?.tenant_id;
    if (!tenantId) throw financeForbidden('Tenant context required');

    const body = (request.body ?? {}) as Record<string, unknown>;
    const promptContext =
      route.source === 'subscription'
        ? UNRESOLVED_PROMPT_CONTEXT
        : await resolveInvoicePromptContext(this.prisma, this.gateways, {
            tenantId,
            provider: route.provider,
            invoiceId: body.invoiceId,
            scope: request.organizationScope,
          });
    request.promptAdmissionDecisionId = await admitLegacyPrompt(
      this.prisma,
      {
        tenantId,
        actorId: request.user?.sub ?? null,
        provider: route.provider,
        context: promptContext,
      },
      new Date(),
    );
    return true;
  }
}
