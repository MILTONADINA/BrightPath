import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { OperationDenialReason } from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  type LegacyPromptContext,
  type LegacyPromptProvider,
  decideLegacyPrompt,
  resolveInvoicePromptContext,
} from './legacy-prompt-admission.helper';
import {
  auditOperation,
  loadExactDecisions,
} from './provider-operation-store.helper';
import { denialException } from './provider-money-messages-identity.helper';

/** Non-secret, immutable server-derived facts from the HTTP admission boundary. */
export interface PromptDispatchAdmission {
  readonly tenantId: string;
  readonly invoiceId: string;
  readonly decisionId: string;
  readonly context: LegacyPromptContext;
}

export interface PromptDispatchRequest extends RoleScopedRequest {
  promptDispatchAdmission?: PromptDispatchAdmission;
}

/** Missing guard output must never turn an HTTP handler into an internal caller. */
export function promptDispatchArgs(
  request: PromptDispatchRequest,
): [string | undefined, PromptDispatchAdmission] {
  if (!request.promptDispatchAdmission)
    throw denialException('operation_not_admitted');
  return [request.tenantId, request.promptDispatchAdmission];
}

/** W2-08a's binding, shared by every invoice-anchored mobile-money prompt. */
export async function bindPromptDispatchGateway(
  prisma: PrismaService,
  stored: Record<string, unknown>,
  args: {
    tenantId: string;
    userId: string;
    invoiceId: string | undefined;
    organizationId: string | null;
    provider: LegacyPromptProvider;
    admission: PromptDispatchAdmission | undefined;
  },
): Promise<Record<string, unknown>> {
  const gateway = Object.freeze({ ...stored });
  const admitted = args.admission;
  // Internal callers retain their existing authorization and provider gates.
  // HTTP handlers always require the admission result via promptDispatchArgs.
  if (!admitted) return gateway;
  const current = await resolveInvoicePromptContext(
    prisma,
    { getForTenant: () => Promise.resolve(gateway) },
    {
      tenantId: args.tenantId,
      provider: args.provider,
      invoiceId: args.invoiceId,
      scope: {
        tenantWide: false,
        organizationIds: args.organizationId ? [args.organizationId] : [],
      },
    },
  );
  const account =
    args.provider === 'mpesa'
      ? gateway.business_shortcode
      : gateway.account_ref;
  const environmentMatches =
    args.provider === 'mpesa'
      ? gateway.is_sandbox === (admitted.context.environment === 'SANDBOX')
      : gateway.merchant_environment ===
        (admitted.context.environment === 'SANDBOX' ? 'sandbox' : 'production');
  let reason: OperationDenialReason | null = null;
  if (
    current.organizationId === null ||
    admitted.tenantId !== args.tenantId ||
    admitted.invoiceId !== args.invoiceId ||
    current.organizationId !== admitted.context.organizationId ||
    current.organizationId !== args.organizationId ||
    account !== admitted.context.accountRef ||
    (args.provider !== 'mpesa' &&
      gateway.merchant_account_ref !== admitted.context.accountRef) ||
    !environmentMatches ||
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
      args.provider,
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
