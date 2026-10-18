/**
 * Bank Transfer Verification API
 *
 * Handles bank transfer request verification.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface BankTransferRequest {
  id: string;
  reference_number: string | null;
  amount: string;
  currency: string | null;
  status: string;
  created_at: string;
  invoice_number: string | null;
  submitted_notes: string | null;
  destination_account: {
    bank_name: string;
    account_name: string;
    account_number: string;
  } | null;
}

export interface BankTransferPage {
  data: BankTransferRequest[];
  meta: { has_more: boolean; next_cursor: string | null };
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

/**
 * Load bank transfer requests with optional status filter
 */
export async function loadBankTransferRequests(
  options: {
    status?: string;
    search?: string;
    cursor?: string;
    limit?: number;
  } = {},
): Promise<BankTransferPage> {
  const { data } = await backendApi.get<BankTransferPage>('/finance/bank-transfers', {
    params: {
      ...(options.status && options.status !== 'all'
        ? { status: options.status }
        : {}),
      ...(options.search?.trim() ? { search: options.search.trim() } : {}),
      ...(options.cursor ? { cursor: options.cursor } : {}),
      limit: Math.min(options.limit ?? 50, 100),
    },
  });
  if (!data || !Array.isArray(data.data) || !data.meta) {
    throw new Error('Bank transfer queue returned an invalid page');
  }
  return data;
}

/**
 * Verify/reject a bank transfer request
 */
export async function verifyBankTransferRequest(
  requestId: string,
  action: 'verify' | 'reject',
  notes: string
): Promise<'completed' | 'failed'> {
  const { data } = await backendApi.patch<{ status?: unknown }>(
    `/finance/bank-transfers/${requestId}/${action}`,
    { notes },
  );
  if (data?.status !== 'completed' && data?.status !== 'failed') {
    throw new Error('Bank transfer review returned an invalid status');
  }
  return data.status;
}
