/**
 * Idempotency Key Management
 * Prevents duplicate payment processing within TTL window
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface IdempotencyRecord {
  key: string;
  created_at: string;
  expires_at: string;
  response_data: unknown;
  status: 'processing' | 'completed';
}

/**
 * Check if idempotency key exists and is still valid
 * Returns cached response if found, null if new request
 */
export async function checkIdempotencyKey(
  supabaseClient: ReturnType<typeof createClient>,
  key: string
): Promise<{ exists: boolean; response?: unknown }> {
  const now = new Date().toISOString();

  // Check for existing key that hasn't expired
  // @ts-ignore - idempotency_keys table exists but types not yet regenerated
  const { data, error } = await supabaseClient
    .from('idempotency_keys')
    .select('key, response_data, status, expires_at')
    .eq('key', key)
    .gt('expires_at', now)
    .maybeSingle();

  if (error) {
    console.error('Error checking idempotency key:', error);
    // Fail open: allow request to proceed if we can't check
    return { exists: false };
  }

  if (data) {
    return {
      exists: true,
      response: (data as any).response_data,
    };
  }

  return { exists: false };
}

/**
 * Store idempotency key with response data
 */
export async function storeIdempotencyKey(
  supabaseClient: ReturnType<typeof createClient>,
  key: string,
  responseData: unknown,
  status: 'processing' | 'completed' = 'completed'
): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + IDEMPOTENCY_TTL_MS);

  // @ts-ignore - idempotency_keys table exists but types not yet regenerated
  const { error } = await supabaseClient
    .from('idempotency_keys')
    // @ts-ignore - type inference pending
    .upsert({
      key,
      response_data: responseData,
      status,
      created_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    });

  if (error) {
    console.error('Error storing idempotency key:', error);
    // Don't throw - this is non-critical
  }
}

/**
 * Cleanup expired idempotency keys (call periodically)
 */
export async function cleanupExpiredKeys(
  supabaseClient: ReturnType<typeof createClient>
): Promise<number> {
  const now = new Date().toISOString();

  // @ts-ignore - idempotency_keys table exists but types not yet regenerated
  const { count, error } = await supabaseClient
    .from('idempotency_keys')
    .delete()
    .lt('expires_at', now);

  if (error) {
    console.error('Error cleaning up idempotency keys:', error);
    return 0;
  }

  return count || 0;
}
