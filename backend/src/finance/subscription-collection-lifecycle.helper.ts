import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma, type subscription_payments } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type ReservationIdentity = {
  paymentId: string;
  tenantId: string;
  invoiceId: string;
  localReference: string;
};

export async function retireSubscriptionCollection(
  prisma: PrismaService,
  identity: ReservationIdentity,
): Promise<void> {
  const retired = await prisma.subscription_payments.updateMany({
    where: {
      id: identity.paymentId,
      tenant_id: identity.tenantId,
      invoice_id: identity.invoiceId,
      payment_reference: identity.localReference,
      status: 'pending',
    },
    data: {
      status: 'failed',
      processed_at: new Date(),
      updated_at: new Date(),
    },
  });
  if (retired.count !== 1) {
    throw new ConflictException(
      'Payment reservation retirement was not durable',
    );
  }
}

export async function handoffStripeSubscriptionCollection(
  prisma: PrismaService,
  identity: ReservationIdentity,
  providerReference: string,
): Promise<void> {
  const handedOff = await prisma.subscription_payments.updateMany({
    where: {
      id: identity.paymentId,
      tenant_id: identity.tenantId,
      invoice_id: identity.invoiceId,
      payment_reference: identity.localReference,
      payment_method: 'card',
      status: 'pending',
    },
    data: { payment_reference: providerReference, updated_at: new Date() },
  });
  if (handedOff.count === 1) return;
  const recovered = await exactMappedReservation(
    prisma,
    identity,
    providerReference,
    'card',
  );
  if (!recovered) {
    throw new ServiceUnavailableException({
      code: 'PAYMENT_HANDOFF_UNCERTAIN',
      message:
        'The provider accepted this payment, but its local handoff is still being reconciled. Do not retry.',
    });
  }
}

const MPESA_ALIAS_PROVIDER = 'mpesa-reference-handoff';

type HandoffAlias = {
  reservation_id: string;
  tenant_id: string;
  invoice_id: string;
  local_reference: string;
  checkout_request_id: string;
};

function exactAlias(value: unknown, expected: HandoffAlias): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const keys = Object.keys(row).sort();
  const expectedKeys = Object.keys(expected).sort();
  return (
    keys.length === expectedKeys.length &&
    keys.every((key, index) => key === expectedKeys[index]) &&
    expectedKeys.every(
      (key) => row[key] === expected[key as keyof HandoffAlias],
    )
  );
}

async function exactMappedReservation(
  prisma: Pick<Prisma.TransactionClient, 'subscription_payments'>,
  identity: ReservationIdentity,
  providerReference: string,
  paymentMethod: string,
): Promise<Pick<subscription_payments, 'id'> | null> {
  return prisma.subscription_payments.findFirst({
    where: {
      id: identity.paymentId,
      tenant_id: identity.tenantId,
      invoice_id: identity.invoiceId,
      payment_reference: providerReference,
      payment_method: paymentMethod,
      status: 'pending',
    },
    select: { id: true },
  });
}

/**
 * Preserve both M-Pesa identities. The callback URL carries the same identity,
 * while this durable alias covers a provider that omits callback query fields.
 */
export async function handoffMpesaSubscriptionCollection(
  prisma: PrismaService,
  identity: ReservationIdentity,
  checkoutRequestId: string,
): Promise<'mapped' | 'aliased'> {
  return prisma.$transaction(async (tx) => {
    const update = () =>
      tx.subscription_payments.updateMany({
        where: {
          id: identity.paymentId,
          tenant_id: identity.tenantId,
          invoice_id: identity.invoiceId,
          payment_reference: identity.localReference,
          payment_method: 'mpesa',
          status: 'pending',
        },
        data: { payment_reference: checkoutRequestId, updated_at: new Date() },
      });
    const first = await update();
    if (first.count === 1) return 'mapped';
    if (
      await exactMappedReservation(tx, identity, checkoutRequestId, 'mpesa')
    ) {
      return 'mapped';
    }

    const alias: HandoffAlias = {
      reservation_id: identity.paymentId,
      tenant_id: identity.tenantId,
      invoice_id: identity.invoiceId,
      local_reference: identity.localReference,
      checkout_request_id: checkoutRequestId,
    };
    const payload = JSON.stringify(alias);
    const rows = await tx.$queryRaw<Array<{ payload: unknown }>>(Prisma.sql`
      INSERT INTO public.webhook_logs (
        tenant_id, provider, event_type, event_id, payload, status
      ) VALUES (
        ${identity.tenantId}::uuid, ${MPESA_ALIAS_PROVIDER},
        'subscription_reference_handoff', ${checkoutRequestId},
        ${payload}::jsonb, 'pending'
      )
      ON CONFLICT (provider, event_id) DO NOTHING
      RETURNING payload
    `);
    const recoveredRows =
      rows.length === 0
        ? await tx.$queryRaw<Array<{ payload: unknown }>>(Prisma.sql`
          SELECT payload FROM public.webhook_logs
          WHERE provider = ${MPESA_ALIAS_PROVIDER}
            AND event_id = ${checkoutRequestId}
          LIMIT 2
        `)
        : [];
    const stored =
      rows.length === 1
        ? rows[0]
        : recoveredRows.length === 1
          ? recoveredRows[0]
          : null;
    if (!stored || !exactAlias(stored.payload, alias)) {
      throw new ServiceUnavailableException({
        code: 'PAYMENT_HANDOFF_UNCERTAIN',
        message:
          'M-Pesa accepted this request, but its reconciliation identity could not be stored. Do not retry.',
      });
    }
    const retry = await update();
    if (retry.count === 1) return 'mapped';
    return 'aliased';
  });
}
