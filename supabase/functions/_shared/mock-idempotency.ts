/**
 * In-memory idempotency storage for testing
 * Used when MOCK_PAYMENTS=true to avoid database dependencies
 */

interface IdempotencyRecord {
  key: string;
  created_at: string;
  expires_at: string;
  response_data: unknown;
  status: 'processing' | 'completed';
}

// In-memory store for testing
const mockIdempotencyStore = new Map<string, IdempotencyRecord>();

/**
 * Check if idempotency key exists in mock storage
 */
export async function checkMockIdempotencyKey(
  key: string
): Promise<{ exists: boolean; response?: unknown }> {
  const now = new Date().toISOString();
  const record = mockIdempotencyStore.get(key);

  if (record && record.expires_at > now) {
    return {
      exists: true,
      response: record.response_data,
    };
  }

  return { exists: false };
}

/**
 * Store idempotency key in mock storage
 */
export async function storeMockIdempotencyKey(
  key: string,
  responseData: unknown,
  status: 'processing' | 'completed' = 'completed'
): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes

  mockIdempotencyStore.set(key, {
    key,
    response_data: responseData,
    status,
    created_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
  });
}

/**
 * Clear mock idempotency storage (for test cleanup)
 */
export function clearMockIdempotencyStore(): void {
  mockIdempotencyStore.clear();
}

/**
 * Get all stored keys (for testing/debugging)
 */
export function getMockIdempotencyKeys(): string[] {
  return Array.from(mockIdempotencyStore.keys());
}
