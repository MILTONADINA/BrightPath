/**
 * Bank Transfer Verification API
 *
 * Handles bank transfer request verification.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// TYPES
// ============================================================================

export interface BankTransferRequest {
  id: string;
  reference_number: string;
  amount: number;
  currency: string;
  user_bank_name: string;
  user_account_name: string;
  user_account_number: string;
  recipient_bank_name: string;
  recipient_account_name: string;
  recipient_account_number: string;
  status: string;
  created_at: string;
  expires_at: string;
  payment_proof_url?: string;
  verification_notes?: string;
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

/**
 * Load bank transfer requests with optional status filter
 */
export async function loadBankTransferRequests(
  filter?: string
): Promise<BankTransferRequest[]> {
  const { data } = await backendApi.get<BankTransferRequest[]>('/finance/bank-transfers', {
    params: filter && filter !== 'all' ? { status: filter } : undefined,
  });
  return data || [];
}

/**
 * Verify/reject a bank transfer request
 */
export async function verifyBankTransferRequest(
  requestId: string,
  action: 'verify' | 'reject',
  notes: string
): Promise<string> {
  const newStatus = action === 'verify' ? 'verified' : 'rejected';
  await backendApi.patch(`/finance/bank-transfers/${requestId}/${action}`, { notes });
  return newStatus;
}

/**
 * Log payment event for bank transfer
 *
 * `amount` maps to CreatePaymentEventDto.amount, which is `@IsExactMoney` —
 * the backend rejects a JSON number, so the figure crosses the wire as an
 * exact decimal string. It arrives here as a number on the read projection
 * (the list endpoint returns Number(Decimal)), so it is converted through
 * exact minor units rather than re-rounded.
 */
export async function logBankTransferPaymentEvent(
  request: BankTransferRequest,
  status: 'completed' | 'failed'
): Promise<void> {
  await backendApi.post('/finance/payment-events', {
    payment_type: 'subscription',
    payment_method: 'bank_transfer',
    amount: toExactMoneyString(request.amount),
    currency: request.currency,
    status,
    transaction_id: request.reference_number,
    description: `Bank transfer ${status === 'completed' ? 'verified' : 'rejected'} - ${request.reference_number}`,
  });
}
