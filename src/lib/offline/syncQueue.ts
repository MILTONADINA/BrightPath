/**
 * Sync Queue Manager
 * 
 * Manages offline operations and syncs when online
 */

import { v4 as uuidv4 } from 'uuid';
import { getDB } from './indexedDB';
import { supabase } from '@/integrations/supabase/client';

export interface SyncQueueItem {
    id: string;
    operation: 'create' | 'update' | 'delete';
    table: string;
    data: Record<string, unknown>;
    timestamp: number;
    retryCount: number;
    status: 'pending' | 'syncing' | 'failed' | 'completed';
    error?: string;
}

/**
 * Add operation to sync queue
 */
export async function queueOperation(
    operation: 'create' | 'update' | 'delete',
    table: string,
    data: Record<string, unknown>
): Promise<string> {
    const db = await getDB();

    const item: SyncQueueItem = {
        id: uuidv4(),
        operation,
        table,
        data,
        timestamp: Date.now(),
        retryCount: 0,
        status: 'pending',
    };

    await db.add('syncQueue', item);

    // Operation added to sync queue

    return item.id;
}

/**
 * Get all pending operations
 */
export async function getPendingOperations(): Promise<SyncQueueItem[]> {
    const db = await getDB();
    const allItems = await db.getAllFromIndex('syncQueue', 'by-status', 'pending');

    // Sort by timestamp (oldest first)
    return allItems.sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Execute a single sync operation
 */
async function executeOperation(item: SyncQueueItem): Promise<void> {
    const { operation, table, data } = item;

    try {
        switch (operation) {
            case 'create': {
                const { error: createError } = await supabase
                    .from(table)
                    .insert(data);
                if (createError) throw createError;
                break;
            }

            case 'update': {
                const { error: updateError } = await supabase
                    .from(table)
                    .update(data)
                    .eq('id', data.id);
                if (updateError) throw updateError;
                break;
            }

            case 'delete': {
                const { error: deleteError } = await supabase
                    .from(table)
                    .delete()
                    .eq('id', data.id);
                if (deleteError) throw deleteError;
                break;
            }
        }
    } catch (error) {
        console.error(`[Sync Queue] Failed to execute ${operation} on ${table}:`, error);
        throw error;
    }
}

/**
 * Process sync queue
 */
export async function processSyncQueue(): Promise<{
    processed: number;
    failed: number;
    errors: Array<{ itemId: string; error: string }>;
}> {
    const db = await getDB();
    const pendingItems = await getPendingOperations();

    if (pendingItems.length === 0) {
        // No pending operations to process
        return { processed: 0, failed: 0, errors: [] };
    }

    // Processing sync queue operations

    let processed = 0;
    let failed = 0;
    const errors: Array<{ itemId: string; error: string }> = [];

    for (const item of pendingItems) {
        // Update status to syncing
        await db.put('syncQueue', { ...item, status: 'syncing' });

        try {
            await executeOperation(item);

            // Mark as completed
            await db.put('syncQueue', {
                ...item,
                status: 'completed',
            });

            processed++;
            // Operation completed successfully

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);

            // Increment retry count
            const newRetryCount = item.retryCount + 1;
            const maxRetries = 3;

            if (newRetryCount >= maxRetries) {
                // Mark as failed
                await db.put('syncQueue', {
                    ...item,
                    status: 'failed',
                    retryCount: newRetryCount,
                    error: errorMessage,
                });
                console.error(`[Sync Queue] Failed after ${maxRetries} retries: ${item.id}`);
            } else {
                // Reset to pending for retry
                await db.put('syncQueue', {
                    ...item,
                    status: 'pending',
                    retryCount: newRetryCount,
                    error: errorMessage,
                });
                console.warn(`[Sync Queue] Retry ${newRetryCount}/${maxRetries}: ${item.id}`);
            }

            failed++;
            errors.push({ itemId: item.id, error: errorMessage });
        }
    }

    // Sync queue processing completed

    return { processed, failed, errors };
}

/**
 * Clear completed operations from queue
 */
export async function clearCompletedOperations(): Promise<number> {
    const db = await getDB();
    const completedItems = await db.getAllFromIndex('syncQueue', 'by-status', 'completed');

    const tx = db.transaction('syncQueue', 'readwrite');
    await Promise.all(completedItems.map(item => tx.store.delete(item.id)));
    await tx.done;

    // Cleared completed operations from queue

    return completedItems.length;
}

/**
 * Get sync queue statistics
 */
export async function getSyncQueueStats(): Promise<{
    pending: number;
    syncing: number;
    completed: number;
    failed: number;
    total: number;
}> {
    const db = await getDB();

    const [pending, syncing, completed, failed] = await Promise.all([
        db.getAllFromIndex('syncQueue', 'by-status', 'pending'),
        db.getAllFromIndex('syncQueue', 'by-status', 'syncing'),
        db.getAllFromIndex('syncQueue', 'by-status', 'completed'),
        db.getAllFromIndex('syncQueue', 'by-status', 'failed'),
    ]);

    return {
        pending: pending.length,
        syncing: syncing.length,
        completed: completed.length,
        failed: failed.length,
        total: pending.length + syncing.length + completed.length + failed.length,
    };
}

/**
 * Retry failed operations
 */
export async function retryFailedOperations(): Promise<void> {
    const db = await getDB();
    const failedItems = await db.getAllFromIndex('syncQueue', 'by-status', 'failed');

    // Reset failed items to pending
    const tx = db.transaction('syncQueue', 'readwrite');
    await Promise.all(
        failedItems.map(item =>
            tx.store.put({
                ...item,
                status: 'pending',
                retryCount: 0,
                error: undefined,
            })
        )
    );
    await tx.done;

    // Reset failed operations to pending for retry
}
