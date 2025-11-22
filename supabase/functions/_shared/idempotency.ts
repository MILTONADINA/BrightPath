import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const logger = (context: string) => ({
  error: (message: string, error: unknown) => {
    console.error(`[${context}] ${message}`, error);
  },
});

/**
 * Idempotency Key Management
 * Prevents duplicate payment processing within TTL window
 */

type IdempotencyDB = {
  idempotency_keys: IdempotencyRecord;
};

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
 * 
 * Uses generic type to accept any SupabaseClient variant
 */
export async function checkIdempotencyKey<
  Database = any,
  SchemaName extends string & keyof Database = "public" extends keyof Database ? "public" : string & keyof Database,
  Schema extends Database[SchemaName] = Database[SchemaName]
>(
  supabaseClient: SupabaseClient<Database, SchemaName, Schema>,
  key: string
): Promise<{ exists: boolean; response?: unknown }> {
  const now = new Date().toISOString();

  // Check for existing key that hasn't expired
  const { data, error } = await supabaseClient
    .from('idempotency_keys')
    .select('key, response_data, status, expires_at')
    .eq('key', key)
    .gt('expires_at', now)
    .maybeSingle();

  if (error) {
    logger("checkIdempotencyKey").error('Error checking idempotency key:', error);
    // Fail open: allow request to proceed if we can't check
    return { exists: false };
  }

  if (data) {
    const record = data as IdempotencyRecord;
    return {
      exists: true,
      response: record.response_data,
    };
  }

  return { exists: false };
}

/**
 * Store idempotency key with response data
 * 
 * Uses generic type to accept any SupabaseClient variant
 */
export async function storeIdempotencyKey<
  Database = any,
  SchemaName extends string & keyof Database = "public" extends keyof Database ? "public" : string & keyof Database,
  Schema extends Database[SchemaName] = Database[SchemaName]
>(
  supabaseClient: SupabaseClient<Database, SchemaName, Schema>,
  key: string,
  responseData: unknown,
  status: 'processing' | 'completed' = 'completed'
): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + IDEMPOTENCY_TTL_MS);

  const { error } = await supabaseClient
    .from('idempotency_keys')
    .upsert({
      key,
      response_data: responseData,
      status,
      created_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    });

  if (error) {
    logger("storeIdempotencyKey").error('Error storing idempotency key:', error);
    // Don't throw - this is non-critical
  }
}

/**
 * Cleanup expired idempotency keys (call periodically)
 * 
 * Uses generic type to accept any SupabaseClient variant
 */
export async function cleanupExpiredKeys<
  Database = any,
  SchemaName extends string & keyof Database = "public" extends keyof Database ? "public" : string & keyof Database,
  Schema extends Database[SchemaName] = Database[SchemaName]
>(
  supabaseClient: SupabaseClient<Database, SchemaName, Schema>
): Promise<number> {
  const now = new Date().toISOString();

  const { count, error } = await supabaseClient
    .from('idempotency_keys')
    .delete()
    .lt('expires_at', now);

  if (error) {
    logger("cleanupExpiredKeys").error('Error cleaning up idempotency keys:', error);
    return 0;
  }

  return count || 0;
}
