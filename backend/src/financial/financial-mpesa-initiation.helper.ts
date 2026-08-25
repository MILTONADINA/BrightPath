import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { currentPaymentDateForWrite } from '../finance/payment-date-guard';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import {
  generateMpesaPassword,
  getMpesaAccessToken,
} from './financial-mpesa-daraja.helper';

export type MpesaInitiationAttempt = {
  id: string;
  provisionalReference: string;
};

type AttemptArgs = {
  tenantId: string;
  studentId: string;
  organizationId: string | null;
  invoiceId: string;
  userId: string;
  amount: Prisma.Decimal.Value;
  phoneNumber: string;
  accountReference: string;
  transactionDesc: string;
  reservationToken: string;
};

type ProviderArgs = {
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  callbackUrl: string;
  amount: number; // justified: Daraja accepts whole KES and the caller proves a bounded safe integer.
  phoneNumber: string;
  accountReference: string;
  transactionDesc: string;
};

export type MpesaStkResponse = {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
};

export class MpesaRequestNotSentError extends Error {}
export class MpesaDefinitiveRejectionError extends Error {}

export class MpesaProviderOutcomeUnknownError extends ServiceUnavailableException {
  constructor(detail: string) {
    super({
      code: 'MPESA_PROVIDER_OUTCOME_UNKNOWN',
      message:
        'The M-Pesa request may have been accepted. Do not retry while it is being reconciled.',
      detail,
    });
  }
}

/** Create the durable attempt before any external side effect can occur. */
export async function createMpesaInitiationAttempt(
  prisma: PrismaService,
  args: AttemptArgs,
): Promise<MpesaInitiationAttempt> {
  const provisionalReference = `provider-outcome-unknown:${args.reservationToken}`;
  const paymentDate = await currentPaymentDateForWrite(prisma, args.tenantId);
  const row = await createPaymentWithReceiptRetry(
    prisma.payments,
    'MPE',
    {
      tenant_id: args.tenantId,
      student_id: args.studentId,
      organization_id: args.organizationId,
      invoice_id: args.invoiceId,
      processed_by: args.userId,
      amount: args.amount,
      currency: 'KES',
      payment_method: 'mpesa',
      payment_date: paymentDate,
      phone_number: args.phoneNumber,
      status: 'pending',
      payment_reference: provisionalReference,
      notes: 'M-Pesa provider outcome awaiting confirmation',
      metadata: {
        provider_outcome: 'not_sent',
        reservation_token: args.reservationToken,
        account_reference: args.accountReference,
        transaction_description: args.transactionDesc,
      },
    },
    { select: { id: true } },
  );
  return { id: row.id, provisionalReference };
}

/** Contact Daraja while distinguishing no-send, rejection, and ambiguity. */
export async function requestMpesaStkPush(
  args: ProviderArgs,
): Promise<MpesaStkResponse> {
  let accessToken: string;
  try {
    accessToken = await getMpesaAccessToken(
      args.baseUrl,
      args.consumerKey,
      args.consumerSecret,
    );
  } catch (error) {
    throw new MpesaRequestNotSentError((error as Error).message);
  }

  const { timestamp, password } = generateMpesaPassword(
    args.shortcode,
    args.passkey,
  );
  let response: Response;
  try {
    response = await fetch(`${args.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        BusinessShortCode: args.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: args.amount,
        PartyA: args.phoneNumber,
        PartyB: args.shortcode,
        PhoneNumber: args.phoneNumber,
        CallBackURL: args.callbackUrl,
        AccountReference: args.accountReference,
        TransactionDesc: args.transactionDesc,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new MpesaProviderOutcomeUnknownError((error as Error).message);
  }

  if (!response.ok) {
    const detail = `M-Pesa STK Push request failed (${response.status}): ${await response.text()}`;
    if (response.status >= 400 && response.status < 500) {
      throw new MpesaDefinitiveRejectionError(detail);
    }
    throw new MpesaProviderOutcomeUnknownError(detail);
  }

  const stkResponse = (await response.json()) as MpesaStkResponse;
  if (stkResponse.ResponseCode !== '0') {
    throw new MpesaDefinitiveRejectionError(
      `M-Pesa STK Push rejected: ${stkResponse.ResponseDescription}`,
    );
  }
  return stkResponse;
}

/** Replace the provisional identity once Daraja returns its reconciliation key. */
export async function finalizeMpesaInitiationAttempt(
  prisma: PrismaService,
  tenantId: string,
  attempt: MpesaInitiationAttempt,
  response: MpesaStkResponse,
): Promise<void> {
  const updated = await prisma.payments.updateMany({
    where: {
      id: attempt.id,
      tenant_id: tenantId,
      status: 'pending',
      payment_reference: attempt.provisionalReference,
      deleted_at: null,
    },
    data: {
      payment_reference: response.CheckoutRequestID,
      notes: `MerchantRequestID: ${response.MerchantRequestID}`,
      metadata: {
        provider_outcome: 'accepted',
        merchant_request_id: response.MerchantRequestID,
      },
      updated_at: new Date(),
    },
  });
  if (updated.count !== 1) {
    await prisma.payments.updateMany({
      where: {
        id: attempt.id,
        tenant_id: tenantId,
        status: 'pending',
        deleted_at: null,
      },
      data: {
        notes: `Daraja accepted ${response.CheckoutRequestID}; payment reference finalization needs reconciliation`,
        metadata: {
          provider_outcome: 'accepted',
          needs_reconciliation: true,
          checkout_request_id: response.CheckoutRequestID,
          merchant_request_id: response.MerchantRequestID,
        },
        updated_at: new Date(),
      },
    });
    throw new MpesaProviderOutcomeUnknownError(
      `Daraja accepted CheckoutRequestID ${response.CheckoutRequestID}, but its provisional payment row could not be finalized`,
    );
  }
}

/** Remove only an attempt that is proven never to have reached Daraja. */
export async function discardMpesaInitiationAttempt(
  prisma: PrismaService,
  tenantId: string,
  attempt: MpesaInitiationAttempt,
): Promise<void> {
  await prisma.payments.deleteMany({
    where: {
      id: attempt.id,
      tenant_id: tenantId,
      status: 'pending',
      payment_reference: attempt.provisionalReference,
    },
  });
}

/** Mark a sent-but-unanswered attempt for reconciliation without releasing it. */
export async function markMpesaInitiationUnknown(
  prisma: PrismaService,
  logger: Logger,
  tenantId: string,
  attempt: MpesaInitiationAttempt,
  error: unknown,
): Promise<void> {
  const detail = (error as Error).message;
  await prisma.payments.updateMany({
    where: {
      id: attempt.id,
      tenant_id: tenantId,
      status: 'pending',
      payment_reference: attempt.provisionalReference,
      deleted_at: null,
    },
    data: {
      notes: `M-Pesa provider outcome unknown: ${detail}`,
      metadata: {
        provider_outcome: 'unknown',
        needs_reconciliation: true,
        detail,
      },
      updated_at: new Date(),
    },
  });
  logger.warn(
    `Retaining ambiguous M-Pesa attempt ${attempt.id} for tenant ${tenantId}: ${detail}`,
  );
}
