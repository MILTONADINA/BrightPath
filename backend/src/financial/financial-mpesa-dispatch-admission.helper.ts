import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import { isGatewayReady } from '../finance/finance-gateway-settings.util';
import {
  bindPromptDispatchGateway,
  type PromptDispatchAdmission,
} from '../finance/prompt-dispatch-admission.helper';
import { denialException } from '../finance/provider-money-messages-identity.helper';

/** Non-secret, server-derived facts from the HTTP admission boundary. */
export type FinancialMpesaAdmission = PromptDispatchAdmission;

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
  return bindPromptDispatchGateway(prisma, gateway, {
    ...args,
    provider: 'mpesa',
  });
}
