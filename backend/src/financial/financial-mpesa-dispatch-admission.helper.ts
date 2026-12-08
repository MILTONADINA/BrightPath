import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import { isGatewayReady } from '../finance/finance-gateway-settings.util';
import {
  type LegacyPromptContext,
  decideLegacyPrompt,
  resolveInvoicePromptContext,
} from '../finance/legacy-prompt-admission.helper';
import {
  auditOperation,
  loadExactDecisions,
} from '../finance/provider-operation-store.helper';
import { denialException } from '../finance/provider-money-messages-identity.helper';
import type { OperationDenialReason } from '../common/graph-provider-money-messages-identity-policy-helper';

/** Non-secret, server-derived facts from the HTTP admission boundary. */
export interface FinancialMpesaAdmission {
  readonly tenantId: string;
  readonly invoiceId: string;
  readonly decisionId: string;
  readonly context: LegacyPromptContext;
}

export interface FinancialPromptRequest extends RoleScopedRequest {
  mpesaPromptAdmission?: FinancialMpesaAdmission;
}

/** A missing guard result must never become an unbound HTTP dispatch. */
export function mpesaAdmissionArg(
  request: FinancialPromptRequest,
): FinancialMpesaAdmission {
  if (!request.mpesaPromptAdmission) {
    throw denialException('operation_not_admitted');
  }
  return request.mpesaPromptAdmission;
}

/** Resolve once for dispatch; compare that same snapshot before any effects. */
export async function resolveMpesaDispatchGateway(
  prisma: PrismaService,
  gateways: FinanceGatewaySettingsService,
  args: {
    tenantId: string;
    userId: string;
    invoiceId: string | undefined;
    organizationId: string | null;
    admission: FinancialMpesaAdmission | undefined;
  },
): Promise<Record<string, unknown>> {
  const stored = await gateways.getForTenant(args.tenantId, 'mpesa');
  const gateway = stored ? Object.freeze({ ...stored }) : null;
  if (!gateway || !gateway.is_enabled || !isGatewayReady('mpesa', gateway)) {
    new Logger('FinancialMpesaService').error(
      'M-Pesa credentials not configured — refusing to record a payment',
    );
    throw new ServiceUnavailableException({
      code: 'MPESA_NOT_CONFIGURED',
      message:
        'M-Pesa is not configured for this tenant. Configure the canonical payment gateway before charging.',
    });
  }
  // Internal callers retain their existing callback/invoice authorization gates;
  // the HTTP alias always supplies its mandatory guard result via the controller.
  const admitted = args.admission;
  if (!admitted) return gateway;

  const current = await resolveInvoicePromptContext(
    prisma,
    { getForTenant: () => Promise.resolve(gateway) },
    {
      tenantId: args.tenantId,
      provider: 'mpesa',
      invoiceId: args.invoiceId,
      scope: {
        tenantWide: false,
        organizationIds: args.organizationId ? [args.organizationId] : [],
      },
    },
  );
  let reason: OperationDenialReason | null = null;
  if (
    current.organizationId === null ||
    admitted.tenantId !== args.tenantId ||
    admitted.invoiceId !== args.invoiceId ||
    current.organizationId !== admitted.context.organizationId ||
    current.organizationId !== args.organizationId ||
    gateway.business_shortcode !== admitted.context.accountRef ||
    gateway.is_sandbox !== (admitted.context.environment === 'SANDBOX') ||
    current.accountRef !== admitted.context.accountRef ||
    current.environment !== admitted.context.environment ||
    current.country !== admitted.context.country ||
    current.currency !== admitted.context.currency
  ) {
    reason = 'provider_account_mismatch';
  } else {
    const decisions = await loadExactDecisions(
      prisma,
      args.tenantId,
      current.organizationId,
      'MONEY',
      'PROMPT',
    );
    const verdict = decideLegacyPrompt(
      args.tenantId,
      'mpesa',
      current,
      decisions.filter((row) => row.id === admitted.decisionId),
      new Date(),
    );
    if (verdict.outcome === 'deny') reason = verdict.reason;
  }
  if (reason) {
    await auditOperation(prisma, {
      tenantId: args.tenantId,
      organizationId: args.organizationId,
      actorId: args.userId,
      action: 'operation.admission.denied',
      intentRef: null,
      operation: 'PROMPT',
      decisionId: null,
      outcome: reason,
    });
    throw denialException(reason);
  }
  return gateway;
}
