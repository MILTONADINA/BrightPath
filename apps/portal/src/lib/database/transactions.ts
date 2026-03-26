/**
 * Transaction idempotency utilities.
 * Uses backend API for idempotency checks — no direct DB access.
 */

import { backendApi } from '@/lib/api/backend-api-client';

interface IdempotencyResult {
  executed: boolean;
  result?: unknown;
}

/**
 * Check if a transaction with the given idempotency key has already been processed.
 */
export async function checkIdempotency(
  key: string,
  tenantId: string,
): Promise<IdempotencyResult> {
  try {
    const { data } = await backendApi.post<IdempotencyResult>(
      '/finance/idempotency/check',
      { key, tenant_id: tenantId },
    );
    return data;
  } catch {
    // If check fails, allow the transaction to proceed (fail-open for availability)
    return { executed: false };
  }
}

/**
 * Record a successful transaction's idempotency key.
 */
export async function recordIdempotency(
  key: string,
  tenantId: string,
  result: unknown,
): Promise<void> {
  try {
    await backendApi.post('/finance/idempotency/record', {
      key,
      tenant_id: tenantId,
      result,
    });
  } catch {
    // Non-critical — the payment was already processed successfully
  }
}
