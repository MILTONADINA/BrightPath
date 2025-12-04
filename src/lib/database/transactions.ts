/**
 * Database Transaction Utilities
 * Provides transaction-like behavior for multi-step operations
 * Uses Supabase RPC functions for atomic operations
 */

import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";

export interface TransactionOperation {
  type: "insert" | "update" | "delete";
  table: string;
  data: Record<string, unknown>;
  where?: Record<string, unknown>;
}

export interface TransactionResult {
  success: boolean;
  data?: unknown;
  error?: string;
  rollback?: () => Promise<void>;
}

/**
 * Execute operations in a transaction-like manner
 * If any operation fails, attempts to rollback previous operations
 */
export async function executeTransaction(
  operations: TransactionOperation[],
  tenantId: string
): Promise<TransactionResult[]> {
  const results: TransactionResult[] = [];
  const rollbackOperations: Array<() => Promise<void>> = [];

  try {
    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      let result: TransactionResult;

      try {
        if (op.type === "insert") {
          const { data, error } = await supabase
            .from(op.table)
            .insert({ ...op.data, tenant_id: tenantId })
            .select()
            .single();

          if (error) throw error;

          result = {
            success: true,
            data,
            rollback: async () => {
              if (data && typeof data === "object" && "id" in data) {
                await supabase
                  .from(op.table)
                  .delete()
                  .eq("id", (data as { id: string }).id)
                  .eq("tenant_id", tenantId);
              }
            },
          };

          if (result.rollback) {
            rollbackOperations.push(result.rollback);
          }
        } else if (op.type === "update") {
          if (!op.where || !op.where.id) {
            throw new Error("Update operation requires 'where.id'");
          }

          // Store old values for rollback
          const { data: oldData } = await supabase
            .from(op.table)
            .select("*")
            .eq("id", op.where.id as string)
            .eq("tenant_id", tenantId)
            .single();

          const { data, error } = await supabase
            .from(op.table)
            .update(op.data)
            .eq("id", op.where.id as string)
            .eq("tenant_id", tenantId)
            .select()
            .single();

          if (error) throw error;

          result = {
            success: true,
            data,
            rollback: async () => {
              if (oldData) {
                await supabase
                  .from(op.table)
                  .update(oldData)
                  .eq("id", op.where!.id as string)
                  .eq("tenant_id", tenantId);
              }
            },
          };

          if (result.rollback) {
            rollbackOperations.push(result.rollback);
          }
        } else if (op.type === "delete") {
          if (!op.where || !op.where.id) {
            throw new Error("Delete operation requires 'where.id'");
          }

          // Store data for rollback
          const { data: oldData } = await supabase
            .from(op.table)
            .select("*")
            .eq("id", op.where.id as string)
            .eq("tenant_id", tenantId)
            .single();

          const { error } = await supabase
            .from(op.table)
            .delete()
            .eq("id", op.where.id as string)
            .eq("tenant_id", tenantId);

          if (error) throw error;

          result = {
            success: true,
            rollback: async () => {
              if (oldData) {
                await supabase
                  .from(op.table)
                  .insert(oldData);
              }
            },
          };

          if (result.rollback) {
            rollbackOperations.push(result.rollback);
          }
        } else {
          throw new Error(`Unknown operation type: ${op.type}`);
        }

        results.push(result);
      } catch (error) {
        // Operation failed - rollback previous operations
        prodConsole.error(`Transaction operation ${i} failed:`, error);

        // Rollback in reverse order
        for (let j = rollbackOperations.length - 1; j >= 0; j--) {
          try {
            await rollbackOperations[j]();
          } catch (rollbackError) {
            prodConsole.error(`Rollback operation ${j} failed:`, rollbackError);
          }
        }

        results.push({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });

        throw error;
      }
    }

    return results;
  } catch (error) {
    prodConsole.error("Transaction failed:", error);
    throw error;
  }
}

/**
 * Generate idempotency key for operations
 */
export function generateIdempotencyKey(operation: string, data: Record<string, unknown>): string {
  const dataString = JSON.stringify(data);
  const hash = btoa(dataString).replace(/[^a-zA-Z0-9]/g, "").substring(0, 16);
  return `${operation}_${Date.now()}_${hash}`;
}

/**
 * Check if operation was already executed (idempotency check)
 */
export async function checkIdempotency(
  key: string,
  tenantId: string
): Promise<{ executed: boolean; result?: unknown }> {
  try {
    const { data, error } = await supabase
      .from("idempotency_keys")
      .select("result, executed_at")
      .eq("idempotency_key", key)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    if (data) {
      return { executed: true, result: data.result };
    }

    return { executed: false };
  } catch (error) {
    prodConsole.error("Idempotency check failed:", error);
    // Fail open - allow operation if check fails
    return { executed: false };
  }
}

/**
 * Record idempotency key after successful operation
 */
export async function recordIdempotency(
  key: string,
  tenantId: string,
  result: unknown
): Promise<void> {
  try {
    await supabase.from("idempotency_keys").insert({
      idempotency_key: key,
      tenant_id: tenantId,
      result,
      executed_at: new Date().toISOString(),
    });
  } catch (error) {
    // Don't fail operation if idempotency recording fails
    prodConsole.error("Failed to record idempotency:", error);
  }
}

