/**
 * Financial API — payment-gateway initiation calls.
 *
 * Extracted from `payments.ts` (300-line cap) when the money fields on these
 * request bodies became exact decimal STRINGS.
 *
 * INV-MONEY-002: `StripeIntentDto.amount` and `MobileMoneyInitiateDto.amount`
 * are `@IsExactMoney` — a JSON number is rejected outright with 400. Callers
 * pass either the user's typed text or a balance derived from the ledger; both
 * go through `toExactMoneyString`, which THROWS on anything that cannot be
 * carried exactly rather than shipping a rounded amount.
 *
 * `MpesaInitiateDto.amount` is deliberately NOT in that group: Daraja charges
 * whole KES, so that DTO keeps `@IsInt` and this module leaves the M-Pesa body
 * untouched.
 */

import { backendApi } from '../backend-api-client';
import { toExactMoneyString } from '@/lib/exact-money';
import type {
  MpesaPaymentInput, MpesaPaymentResult,
  StripePaymentIntentResult, MobileMoneyPaymentResult,
} from './types';

// M-Pesa — whole-shilling integer amount (MpesaInitiateDto @IsInt), not @IsExactMoney.
export async function initiateMpesaPayment(input: MpesaPaymentInput): Promise<MpesaPaymentResult> {
  const { data } = await backendApi.post<MpesaPaymentResult>('/finance/mpesa/initiate', input);
  return data;
}

// Stripe — StripeIntentDto { invoiceId, amount: exact decimal string }.
export async function createStripePaymentIntent(
  invoiceId: string,
  amount: string | number
): Promise<StripePaymentIntentResult> {
  const { data } = await backendApi.post<StripePaymentIntentResult>('/finance/stripe/create-intent', {
    invoiceId,
    amount: toExactMoneyString(amount),
  });
  return data;
}

// MTN / Airtel
// Body must match MobileMoneyInitiateDto exactly (invoiceId UUID, phone,
// amount exact decimal string >= 1, reference). The DTO has NO `currency`
// field, so the global forbidNonWhitelisted ValidationPipe 400s any stray key —
// the caller maps phoneNumber->phone and passes the invoice balance as amount
// + a reference.
export async function initiateMTNPayment(
  invoiceId: string,
  phone: string,
  amount: string | number,
  reference: string
): Promise<MobileMoneyPaymentResult> {
  const { data } = await backendApi.post<MobileMoneyPaymentResult>(
    '/finance/payments/mtn/initiate',
    { invoiceId, phone, amount: toExactMoneyString(amount), reference }
  );
  return data;
}

export async function initiateAirtelPayment(
  invoiceId: string,
  phone: string,
  amount: string | number,
  reference: string
): Promise<MobileMoneyPaymentResult> {
  const { data } = await backendApi.post<MobileMoneyPaymentResult>(
    '/finance/payments/airtel/initiate',
    { invoiceId, phone, amount: toExactMoneyString(amount), reference }
  );
  return data;
}
