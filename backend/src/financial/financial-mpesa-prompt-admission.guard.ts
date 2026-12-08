import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiConflictResponse, ApiForbiddenResponse } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import { RequireMobileMoney } from '../finance/mobile-money-entitlement.guard';
import type { FinancialPromptRequest } from './financial-mpesa-dispatch-admission.helper';
import {
  decideLegacyPrompt,
  resolveInvoicePromptContext,
  UNRESOLVED_PROMPT_CONTEXT,
} from '../finance/legacy-prompt-admission.helper';
import {
  auditOperation,
  loadExactDecisions,
} from '../finance/provider-operation-store.helper';
import { denialException } from '../finance/provider-money-messages-identity.helper';

/** US-75.3 admission for the legacy snake-case invoice_id wire contract. */
@Injectable()
export class FinancialMpesaPromptAdmissionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FinancialPromptRequest>();
    const tenantId = requireTenantId(
      request.tenantId ?? request.user.tenant_id,
    );
    const body = (request.body ?? {}) as Record<string, unknown>;
    const invoiceId = body.invoice_id;
    const scope = request.organizationScope;
    const invoice =
      typeof invoiceId === 'string' && isUUID(invoiceId)
        ? await this.prisma.invoices.findFirst({
            where: {
              id: invoiceId,
              tenant_id: tenantId,
              deleted_at: null,
              ...(scope?.tenantWide
                ? {}
                : { organization_id: { in: scope?.organizationIds ?? [] } }),
            },
            select: { organization_id: true },
          })
        : null;
    const organizationId = invoice?.organization_id ?? null;
    const decisions = organizationId
      ? await loadExactDecisions(
          this.prisma,
          tenantId,
          organizationId,
          'MONEY',
          'PROMPT',
        )
      : [];
    // No PROMPT decision: refuse before decrypting/reading gateway settings.
    // COLLECTION and REFUND decisions cannot enable this alias either.
    const promptContext = decisions.length
      ? await resolveInvoicePromptContext(this.prisma, this.gateways, {
          tenantId,
          provider: 'mpesa',
          invoiceId,
          scope,
        })
      : { ...UNRESOLVED_PROMPT_CONTEXT, organizationId };
    const verdict = decideLegacyPrompt(
      tenantId,
      'mpesa',
      promptContext,
      decisions,
      new Date(),
    );
    if (verdict.outcome === 'allow') {
      request.mpesaPromptAdmission = Object.freeze({
        tenantId,
        invoiceId: String(invoiceId),
        decisionId: verdict.decisionId,
        context: Object.freeze({ ...promptContext }),
      });
      return true;
    }
    await auditOperation(this.prisma, {
      tenantId,
      organizationId,
      actorId: request.user.sub,
      action: 'operation.admission.denied',
      intentRef: null,
      operation: 'PROMPT',
      decisionId: null,
      outcome: verdict.reason,
    });
    throw denialException(verdict.reason);
  }
}

export const FinancialMpesaPrompt = () =>
  applyDecorators(
    RequireMobileMoney(),
    UseGuards(FinancialMpesaPromptAdmissionGuard),
    ApiForbiddenResponse({
      description:
        'PROVIDER.OPERATION.NOT_ADMITTED or PROVIDER.ACCOUNT.MISMATCH: no current exact PROMPT decision for this provider, account, environment, country, currency and school',
    }),
    ApiConflictResponse({
      description:
        'PROVIDER.AUTHORITY.STALE: the PROMPT decision is expired or revoked',
    }),
  );
