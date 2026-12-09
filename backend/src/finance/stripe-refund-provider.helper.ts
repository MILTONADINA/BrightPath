import { providerAxios } from '../common/provider-http-deadline.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const STRIPE_REQUEST_TIMEOUT_MS = 15000;

export type RefundResult = {
  success: boolean;
  refund_id: string;
  status: 'pending' | 'completed' | 'failed';
  failure_reason?: string;
};

/**
 * FR-020 (BP-DEBT-WRITEOFF-001, BP-BLUEPRINT-0269-R05-AC-001): the explicit
 * outcome of one provider refund attempt.
 *  - succeeded: the provider confirmed the refund;
 *  - pending: the provider accepted it under a known refund id;
 *  - failed: the provider definitively refused it (headroom is released);
 *  - indeterminate: a timeout, transport error or unreadable response — the
 *    refund may or may not exist. It is neither failed nor succeeded: its
 *    reservation keeps holding headroom exactly once, it is never re-POSTed and
 *    it resolves only through reconciliation of the stable idempotency key or
 *    the signed provider webhook.
 */
export type RefundOutcome =
  'succeeded' | 'pending' | 'failed' | 'indeterminate';

/** The provider status recorded on a payment for an indeterminate attempt. */
export const INDETERMINATE_PROVIDER_STATUS = 'indeterminate';

export function classifyRefundOutcome(result: RefundResult): RefundOutcome {
  if (result.status === 'completed' && result.success) return 'succeeded';
  if (result.status === 'failed' && !result.success) return 'failed';
  if (result.status === 'pending' && result.success && result.refund_id) {
    return 'pending';
  }
  // Every other shape — including an unknown provider status, a missing refund
  // id and a lost response — is indeterminate, never failed.
  return 'indeterminate';
}

/** True when the outcome still holds refund headroom (everything but failed). */
export function refundOutcomeHoldsHeadroom(outcome: RefundOutcome): boolean {
  return outcome !== 'failed';
}

/**
 * The provider boundary of a refund. Production uses the Stripe adapter; tests
 * and sandboxes inject their own. The orchestration never retries a call that
 * threw: a throw is an indeterminate outcome, not a failure.
 */
export interface RefundProviderAdapter {
  issue(request: {
    body: string;
    idempotencyKey: string;
  }): Promise<RefundResult>;
}

export function stripeRefundAdapter(secretKey: string): RefundProviderAdapter {
  return {
    issue: (request) =>
      issueStripeRefund({
        secretKey,
        body: request.body,
        idempotencyKey: request.idempotencyKey,
      }),
  };
}

export const FAILED_REFUND_RESULT: RefundResult = {
  success: false,
  refund_id: '',
  status: 'failed',
};

type StripeRefundWire = {
  id?: unknown;
  status?: unknown;
  failure_reason?: unknown;
};

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function mapStripeRefundResult(value: unknown): RefundResult {
  const wire = (value ?? {}) as StripeRefundWire;
  const refundId = text(wire.id);
  const providerStatus = text(wire.status).toLowerCase();
  const failureReason = text(wire.failure_reason) || undefined;
  if (!refundId) {
    return {
      success: false,
      refund_id: '',
      status: 'pending',
      failure_reason: 'Provider returned an indeterminate refund response',
    };
  }
  if (providerStatus === 'succeeded') {
    return { success: true, refund_id: refundId, status: 'completed' };
  }
  if (providerStatus === 'pending' || providerStatus === 'requires_action') {
    return { success: true, refund_id: refundId, status: 'pending' };
  }
  if (providerStatus === 'failed' || providerStatus === 'canceled') {
    return {
      success: false,
      refund_id: refundId,
      status: 'failed',
      ...(failureReason ? { failure_reason: failureReason } : {}),
    };
  }
  return {
    success: false,
    refund_id: refundId,
    status: 'pending',
    failure_reason:
      failureReason ?? 'Provider returned an indeterminate refund status',
  };
}

export async function recordStripeRefund(
  prisma: PrismaService,
  args: {
    tenantId: string;
    paymentId: string;
    idempotencyKey: string;
    /** null when no provider refund id is known (indeterminate attempt). */
    providerRefundId: string | null;
    providerStatus: string;
    failureReason?: string;
    requestedAmount?: string;
  },
): Promise<void> {
  const record = JSON.stringify({
    provider_refund_id: args.providerRefundId,
    provider_status: args.providerStatus || 'unknown',
    requested_amount:
      args.requestedAmount == null ? 'full' : args.requestedAmount.toString(),
    failure_reason: args.failureReason ?? null,
    recorded_at: new Date().toISOString(),
  });
  const count = await prisma.$executeRaw(Prisma.sql`
    UPDATE payments
    SET metadata =
      (CASE WHEN jsonb_typeof(metadata) = 'object' THEN metadata ELSE '{}'::jsonb END)
      || jsonb_build_object(
        'stripe_refunds',
        (CASE
          WHEN jsonb_typeof(metadata->'stripe_refunds') = 'object'
            THEN metadata->'stripe_refunds'
          ELSE '{}'::jsonb
        END) || jsonb_build_object(${args.idempotencyKey}, ${record}::jsonb)
      ),
      updated_at = NOW()
    WHERE id = ${args.paymentId}::uuid
      AND tenant_id = ${args.tenantId}::uuid
      AND deleted_at IS NULL
  `);
  if (count !== 1) {
    throw new Error(
      `Stripe refund result could not be recorded for ${args.paymentId}`,
    );
  }
}

export async function issueStripeRefund(args: {
  secretKey: string;
  body: string;
  idempotencyKey: string;
}): Promise<RefundResult> {
  const response = await providerAxios.post(
    'https://api.stripe.com/v1/refunds',
    args.body,
    {
      headers: {
        Authorization: `Bearer ${args.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': args.idempotencyKey,
      },
      timeout: STRIPE_REQUEST_TIMEOUT_MS,
    },
  );
  return mapStripeRefundResult(response.data);
}
