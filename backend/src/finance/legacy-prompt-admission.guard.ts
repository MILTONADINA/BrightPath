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

import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';
import {
  type LegacyPromptProvider,
  type LegacyPromptSource,
  UNRESOLVED_PROMPT_CONTEXT,
  admitLegacyPrompt,
  resolveInvoicePromptContext,
  resolveInvoicePromptOrganizationId,
} from './legacy-prompt-admission.helper';
import { financeForbidden } from './finance-refusal';
import type { PromptDispatchRequest } from './prompt-dispatch-admission.helper';
import { loadExactDecisions } from './provider-operation-store.helper';

export const LEGACY_PROMPT_ADMISSION_KEY = 'legacy_prompt_admission';

export interface LegacyPromptRoute {
  provider: LegacyPromptProvider;
  source: LegacyPromptSource;
}

/** Non-secret admission snapshot plus the legacy decision-id projection. */
export interface PromptAdmittedRequest extends PromptDispatchRequest {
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
    const invoiceId = body.invoiceId;
    const scope = request.organizationScope;
    const organizationId =
      route.source === 'invoice'
        ? await resolveInvoicePromptOrganizationId(this.prisma, {
            tenantId,
            invoiceId,
            scope,
          })
        : null;
    const decisions = organizationId
      ? await loadExactDecisions(
          this.prisma,
          tenantId,
          organizationId,
          'MONEY',
          'PROMPT',
        )
      : [];
    // Presence is checked before any gateway read. Exact tuple admission below
    // and dispatch-time revalidation still use the original PROMPT authority.
    const promptContext = decisions.some(
      (d) => d.family === 'MONEY' && d.operation === 'PROMPT',
    )
      ? await resolveInvoicePromptContext(this.prisma, this.gateways, {
          tenantId,
          provider: route.provider,
          invoiceId,
          scope,
        })
      : { ...UNRESOLVED_PROMPT_CONTEXT, organizationId };
    request.promptAdmissionDecisionId = await admitLegacyPrompt(
      this.prisma,
      {
        tenantId,
        actorId: request.user?.sub ?? null,
        provider: route.provider,
        context: promptContext,
        decisions,
      },
      new Date(),
    );
    request.promptDispatchAdmission = Object.freeze({
      tenantId,
      invoiceId: String(body.invoiceId),
      decisionId: request.promptAdmissionDecisionId,
      context: Object.freeze({ ...promptContext }),
    });
    return true;
  }
}
