import {
  ConflictException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { currentPaymentDateForWrite } from '../finance/payment-date-guard';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import {
  generateMpesaPassword,
  getMpesaAccessToken,
} from './financial-mpesa-daraja.helper';
import { lockAndAssertPaymentRelations } from '../finance/finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from '../finance/finance-relation-integrity-preflight.helper';
import {
  isValidMpesaCharge,
  resolveLockedChargeContext,
} from '../finance/finance-gateway-invoice.helper';
import {
  merchantIdentityMetadata,
  recheckSchoolFeeMerchantBinding,
} from '../finance/merchant-initiation-binding.guard';
import type { MerchantIdentity } from '../organization/organization-merchant-binding.helper';

export type MpesaInitiationAttempt = {
  id: string;
  provisionalReference: string;
};

type AttemptArgs = {
  tenantId: string;
  /** Deprecated compatibility fields; the locked invoice is authoritative. */
  studentId?: string;
  organizationId?: string | null;
  invoiceId: string;
  userId: string;
  amount: Prisma.Decimal.Value;
  phoneNumber: string;
  accountReference: string;
  transactionDesc: string;
  reservationToken: string;
  /** FR-014: identity resolved by resolveSchoolFeeMerchantBinding. */
  merchant: MerchantIdentity;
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

type AttemptRow = {
  invoice_id: string | null;
  metadata: Prisma.JsonValue | null;
};

function metadataRecord(value: Prisma.JsonValue | null): Prisma.JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}

async function readPendingAttempt(
  tx: Prisma.TransactionClient,
  tenantId: string,
  attempt: MpesaInitiationAttempt,
): Promise<AttemptRow | null> {
  return tx.payments.findFirst({
    where: {
      id: attempt.id,
      tenant_id: tenantId,
      status: 'pending',
      payment_reference: attempt.provisionalReference,
      deleted_at: null,
    },
    select: { invoice_id: true, metadata: true },
  });
}

async function quarantineAcceptedAttempt(
  tx: Prisma.TransactionClient,
  tenantId: string,
  attempt: MpesaInitiationAttempt,
  accepted: Pick<MpesaStkResponse, 'CheckoutRequestID' | 'MerchantRequestID'>,
  reason: string,
): Promise<boolean> {
  const live = await readPendingAttempt(tx, tenantId, attempt);
  if (!live) return false;
  const updated = await tx.payments.updateMany({
    where: {
      id: attempt.id,
      tenant_id: tenantId,
      status: 'pending',
      payment_reference: attempt.provisionalReference,
      invoice_id: live.invoice_id,
      deleted_at: null,
    },
    data: {
      invoice_id: null,
      notes: `Daraja accepted ${accepted.CheckoutRequestID}; payment requires reconciliation`,
      metadata: {
        ...metadataRecord(live.metadata),
        provider_outcome: 'accepted',
        provider_confirmed: true,
        needs_reconciliation: true,
        review_reason: reason,
        original_invoice_id: live.invoice_id,
        checkout_request_id: accepted.CheckoutRequestID,
        merchant_request_id: accepted.MerchantRequestID,
      },
      updated_at: new Date(),
    },
  });
  return updated.count === 1;
}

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
  return prisma.$transaction(async (tx) => {
    // The detached gateway lookup is only an authorization preflight. A
    // concurrent payment can change the invoice balance or relation graph
    // before this write transaction begins, so derive every payment identity
    // again while the invoice lock is held. Never trust student/organization
    // values carried across that race window.
    const context = await resolveLockedChargeContext(
      tx,
      args.tenantId,
      args.invoiceId,
    );
    if (!context || !isValidMpesaCharge(args.amount, context)) {
      throw new ConflictException(
        'Invoice balance or currency changed before M-Pesa initiation',
      );
    }
    const merchant = await recheckSchoolFeeMerchantBinding(
      tx,
      args.tenantId,
      context.organizationId,
      args.merchant,
    );
    const row = await createPaymentWithReceiptRetry(
      tx.payments,
      'MPE',
      {
        tenant_id: args.tenantId,
        student_id: context.studentId,
        organization_id: context.organizationId,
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
          ...merchantIdentityMetadata(merchant),
        },
      },
      { select: { id: true } },
    );
    await lockAndAssertPaymentRelations(tx, {
      tenantId: args.tenantId,
      paymentId: row.id,
      context: 'Created M-Pesa initiation payment',
    });
    return { id: row.id, provisionalReference };
  });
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
  const finalized = await prisma.$transaction(async (tx) => {
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: attempt.id,
        context: 'Accepted M-Pesa initiation payment',
      });
    } catch (error) {
      if (!(error instanceof FinanceRelationIntegrityException)) throw error;
      return quarantineAcceptedAttempt(
        tx,
        tenantId,
        attempt,
        response,
        'relation_integrity_failure',
      );
    }
    const updated = await tx.payments.updateMany({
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
    if (updated.count === 1) return true;
    return quarantineAcceptedAttempt(
      tx,
      tenantId,
      attempt,
      response,
      'payment_reference_finalization_failed',
    );
  });
  if (!finalized) {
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
  await prisma.$transaction(async (tx) => {
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId: attempt.id,
      context: 'Unsent M-Pesa initiation payment',
    });
    const deleted = await tx.payments.deleteMany({
      where: {
        id: attempt.id,
        tenant_id: tenantId,
        status: 'pending',
        payment_reference: attempt.provisionalReference,
        deleted_at: null,
      },
    });
    if (deleted.count !== 1) {
      throw new ConflictException('M-Pesa initiation attempt changed');
    }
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
  await prisma.$transaction(async (tx) => {
    let relationPoisoned = false;
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: attempt.id,
        context: 'Ambiguous M-Pesa initiation payment',
      });
    } catch (relationError) {
      if (!(relationError instanceof FinanceRelationIntegrityException)) {
        throw relationError;
      }
      relationPoisoned = true;
    }
    const live = await readPendingAttempt(tx, tenantId, attempt);
    if (!live) throw new ConflictException('M-Pesa initiation attempt changed');
    const updated = await tx.payments.updateMany({
      where: {
        id: attempt.id,
        tenant_id: tenantId,
        status: 'pending',
        payment_reference: attempt.provisionalReference,
        invoice_id: live.invoice_id,
        deleted_at: null,
      },
      data: {
        ...(relationPoisoned ? { invoice_id: null } : {}),
        notes: `M-Pesa provider outcome unknown: ${detail}`,
        metadata: {
          ...metadataRecord(live.metadata),
          provider_outcome: 'unknown',
          needs_reconciliation: true,
          detail,
          ...(relationPoisoned
            ? {
                review_reason: 'relation_integrity_failure',
                original_invoice_id: live.invoice_id,
              }
            : {}),
        },
        updated_at: new Date(),
      },
    });
    if (updated.count !== 1) {
      throw new ConflictException('M-Pesa initiation attempt changed');
    }
  });
  logger.warn(
    `Retaining ambiguous M-Pesa attempt ${attempt.id} for tenant ${tenantId}: ${detail}`,
  );
}
