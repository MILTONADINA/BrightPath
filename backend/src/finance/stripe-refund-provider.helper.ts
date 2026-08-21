import axios from 'axios';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type RefundResult = {
  success: boolean;
  refund_id: string;
  status: 'pending' | 'completed' | 'failed';
  failure_reason?: string;
};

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
  if (!refundId) return FAILED_REFUND_RESULT;
  if (providerStatus === 'succeeded') {
    return { success: true, refund_id: refundId, status: 'completed' };
  }
  if (providerStatus === 'pending' || providerStatus === 'requires_action') {
    return { success: true, refund_id: refundId, status: 'pending' };
  }
  return {
    success: false,
    refund_id: refundId,
    status: 'failed',
    ...(failureReason ? { failure_reason: failureReason } : {}),
  };
}

async function recordStripeRefund(
  prisma: PrismaService,
  args: {
    tenantId: string;
    paymentId: string;
    idempotencyKey: string;
    providerRefundId: string;
    providerStatus: string;
    failureReason?: string;
    requestedAmount?: number; // justified: INV-MONEY-002 — audit metadata only after the Stripe body was converted to exact minor units.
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

export async function issueStripeRefund(
  prisma: PrismaService,
  args: {
    tenantId: string;
    paymentId: string;
    secretKey: string;
    body: string;
    idempotencyKey: string;
    requestedAmount?: number; // justified: INV-MONEY-002 — audit metadata only after the Stripe body was converted to exact minor units.
  },
): Promise<RefundResult> {
  const response = await axios.post(
    'https://api.stripe.com/v1/refunds',
    args.body,
    {
      headers: {
        Authorization: `Bearer ${args.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': args.idempotencyKey,
      },
      timeout: 15000,
    },
  );
  const wire = (response.data ?? {}) as StripeRefundWire;
  const result = mapStripeRefundResult(wire);
  if (result.refund_id) {
    await recordStripeRefund(prisma, {
      tenantId: args.tenantId,
      paymentId: args.paymentId,
      idempotencyKey: args.idempotencyKey,
      providerRefundId: result.refund_id,
      providerStatus: text(wire.status).toLowerCase(),
      failureReason: result.failure_reason,
      requestedAmount: args.requestedAmount,
    });
  }
  return result;
}
