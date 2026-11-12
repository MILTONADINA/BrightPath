/**
 * US-07.8 / FR-008 (BP-HEALTH-BILLING-001): create a clinical-service financial
 * obligation through the NestJS backend only.
 *
 * Contract: POST /clinical/obligations (CreateClinicalObligationDto: learner_id,
 * encounter_id, intent_id, service_item_ref, currency_code, amount (decimal
 * string), payer_ref). There is no field for diagnosis, treatment or any
 * clinical text, and the response carries no clinical linkage. A completed
 * encounter never charges a payer by itself.
 */
import { useMutation } from '@tanstack/react-query';
import {
  postClinicalIntent,
  type RegistrySource,
} from '@/pages/clinical/emergency/clinicalActionShared';

export interface CreateObligationInput {
  learner_id: string;
  encounter_id: string;
  intent_id: string;
  service_item_ref: string;
  currency_code: string;
  amount: string;
  payer_ref: string;
}

export type ObligationDispatchState =
  | 'pending'
  | 'sent'
  | 'refused'
  | 'indeterminate'
  | (string & {});

export interface ObligationResult {
  id: string;
  service_item_ref: string;
  currency_code: string;
  /** Decimal string; never parsed to a float or summed across currencies. */
  amount: string;
  payer_ref: string;
  obligation_state: 'open' | 'cancelled' | (string & {});
  dispatch_state: ObligationDispatchState;
  replayed: boolean;
}

export const OBLIGATIONS_PATH = '/clinical/obligations';

/** Spec working labels (API table: 422 PAYER_AUTHORITY_MISSING, ITEM_NOT_APPROVED). */
export const BILLING_REFUSAL_CODES: readonly string[] = [
  'PAYER_AUTHORITY_MISSING',
  'ITEM_NOT_APPROVED',
];

/** Same rule as the DTO: positive, up to 10 integer digits and 2 decimals, zero refused. */
const AMOUNT_PATTERN = /^(?!0+(\.0{1,2})?$)\d{1,10}(\.\d{1,2})?$/;
export function isAmountValid(amount: string): boolean {
  return AMOUNT_PATTERN.test(amount.trim());
}

/** A hand-off that is not confirmed sent or refused is unconfirmed and not repeatable. */
export function isHandOffUnconfirmed(state: ObligationDispatchState): boolean {
  return state !== 'sent' && state !== 'refused';
}

export async function createObligation(input: CreateObligationInput): Promise<ObligationResult> {
  return postClinicalIntent<ObligationResult>(OBLIGATIONS_PATH, {
    learner_id: input.learner_id,
    encounter_id: input.encounter_id,
    intent_id: input.intent_id,
    service_item_ref: input.service_item_ref,
    currency_code: input.currency_code,
    amount: input.amount.trim(),
    payer_ref: input.payer_ref,
  });
}

export function useCreateClinicalObligation() {
  return useMutation({
    mutationKey: ['clinical', 'billing', 'obligation'],
    mutationFn: createObligation,
    retry: false,
  });
}

export interface ServiceItemOption {
  service_item_ref: string;
  label: string;
  /** ISO 4217 currencies the item is approved in. */
  currencies: readonly string[];
}

export interface PayerOption {
  payer_ref: string;
  label: string;
}

/**
 * Approved clinical service items. The backend has no read operation for the
 * catalogue yet (server port, unconfigured = nothing approved), so the source
 * is unavailable and creating an obligation stays disabled (deny by default).
 */
export function useClinicalServiceItems(): RegistrySource<ServiceItemOption> {
  return { options: [], available: false };
}

/** Payers with current authority. No read operation exists yet: unavailable (deny by default). */
export function useClinicalPayers(): RegistrySource<PayerOption> {
  return { options: [], available: false };
}
