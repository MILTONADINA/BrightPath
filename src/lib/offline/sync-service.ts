/**
 * Data Sync Service for Offline-First
 * 
 * Handles:
 * - Data preloading when online
 * - Queueing operations when offline
 * - Syncing when back online
 * - Conflict resolution
 */

import { getDB, OfflineCache, MetadataStore } from './indexedDB';
import { supabase } from '@/integrations/supabase/client';

export interface SyncAction {
    id: string;
    operation: 'create' | 'update' | 'delete';
    table: string;
    data: Record<string, unknown>;
    timestamp: number;
    retryCount: number;
    status: 'pending' | 'syncing' | 'failed' | 'completed';
    error?: string;
}

export class DataSyncService {
    private syncInterval: number | null = null;
    private isSyncing = false;

    /**
     * Initialize sync service
     */
    async initialize(): Promise<void> {
        // Start periodic sync check (every 30 seconds)
        this.startPeriodicSync();

        // Listen for online events
        window.addEventListener('online', () => {
            // Device is online, starting sync
            this.processSyncQueue();
        });

        // Preload data if online
        if (navigator.onLine) {
            await this.preloadOfflineData();
        }
    }

    /**
     * Preload critical data for offline access
     */
    async preloadOfflineData(): Promise<void> {
        if (!navigator.onLine) {
            // Offline - skipping data preload
            return;
        }

        try {
            // Starting offline data preload

            // Get user's organization
            const { data: user } = await supabase.auth.getUser();
            if (!user.user) {
                // No authenticated user - cannot preload data
                return;
            }

            const { data: userOrgs } = await supabase
                .from('user_organizations')
                .select('organization_id, role')
                .eq('user_id', user.user.id)
                .single();

            if (!userOrgs) {
                // No organization found for user
                return;
            }

            const orgId = userOrgs.organization_id;
            const role = userOrgs.role;

            // Preload students
            await this.preloadEntity('students', {
                filter: { organization_id: orgId },
                limit: role === 'teacher' ? 500 : 50, // Teachers need more students
            });

            // Preload classes (if teacher or admin)
            if (['teacher', 'school_admin', 'principal'].includes(role)) {
                await this.preloadEntity('classes', {
                    filter: { organization_id: orgId },
                });
            }

            // Preload subjects
            await this.preloadEntity('subjects', {
                filter: { organization_id: orgId },
            });

            // Preload recent attendance (last 7 days)
            if (['teacher', 'school_admin'].includes(role)) {
                const sevenDaysAgo = new Date();
                sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

                await this.preloadEntity('attendance', {
                    filter: {
                        organization_id: orgId,
                        date: { gte: sevenDaysAgo.toISOString() },
                    },
                });
            }

            // Preload user's messages (last 30 days)
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            await this.preloadEntity('messages', {
                filter: {
                    created_at: { gte: thirtyDaysAgo.toISOString() },
                },
                limit: 100,
            });

            // Offline data preload complete
        } catch (error) {
            console.error('Error preloading offline data:', error);
        }
    }

    /**
     * Preload a specific entity type
     */
    private async preloadEntity(
        entityType: string,
        options: { filter?: Record<string, unknown>; limit?: number } = {}
    ): Promise<void> {
        try {
            let query = supabase.from(entityType).select('*');

            // Apply filters
            if (options.filter) {
                Object.entries(options.filter).forEach(([key, value]) => {
                    if (typeof value === 'object' && value !== null && 'gte' in (value as object)) {
                        query = query.gte(key, (value as { gte: string }).gte);
                    } else {
                        query = query.eq(key, value as string);
                    }
                });
            }

            // Apply limit
            if (options.limit) {
                query = query.limit(options.limit);
            }

            const { data, error } = await query;

            if (error) throw error;

            if (data && data.length > 0) {
                // Save to IndexedDB
                await OfflineCache.saveMany(entityType as 'students' | 'attendance' | 'grades' | 'invoices' | 'messages' | 'syncQueue' | 'metadata', data as Record<string, unknown>[]);
                await MetadataStore.setLastSync(entityType);
                // Preloaded data for offline use
            }
        } catch (error) {
            console.error(`Error preloading ${entityType}:`, error);
        }
    }

    /**
     * Queue an action for later sync
     */
    async queueAction(action: Omit<SyncAction, 'id' | 'timestamp' | 'retryCount' | 'status'>): Promise<void> {
        const db = await getDB();

        const syncAction: SyncAction = {
            ...action,
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            retryCount: 0,
            status: 'pending',
        };

        await db.add('syncQueue', syncAction);

        // Action queued for later sync

        // Try to sync immediately if online
        if (navigator.onLine) {
            await this.processSyncQueue();
        }
    }

    /**
     * Process the sync queue
     */
    async processSyncQueue(): Promise<void> {
        if (this.isSyncing) {
            // Sync already in progress
            return;
        }

        if (!navigator.onLine) {
            // Offline - skipping sync
            return;
        }

        this.isSyncing = true;

        try {
            const db = await getDB();
            const pendingActions = await db.getAllFromIndex('syncQueue', 'by-status', 'pending');

            // Processing pending sync actions

            for (const action of pendingActions) {
                try {
                    // Update status to syncing
                    await db.put('syncQueue', { ...action, status: 'syncing' });

                    // Execute the action
                    await this.executeAction(action);

                    // Remove from queue on success
                    await db.delete('syncQueue', action.id);
                    // Sync successful
                } catch (error) {
                    console.error(`Sync failed for ${action.operation} on ${action.table}:`, error);

                    // Increment retry count
                    const updatedAction = {
                        ...action,
                        status: 'failed' as const,
                        retryCount: action.retryCount + 1,
                        error: error instanceof Error ? error.message : 'Unknown error',
                    };

                    // If max retries exceeded (5), keep as failed
                    // Otherwise, set back to pending for retry
                    if (updatedAction.retryCount >= 5) {
                        await db.put('syncQueue', { ...updatedAction, status: 'failed' });
                    } else {
                        await db.put('syncQueue', { ...updatedAction, status: 'pending' });
                    }
                }
            }

            // Sync queue processing complete
        } finally {
            this.isSyncing = false;
        }
    }

    /**
     * Execute a sync action
     */
    private async executeAction(action: SyncAction): Promise<unknown> {
        const { operation, table, data } = action;

        switch (operation) {
            case 'create':
                return await supabase.from(table).insert(data);

            case 'update':
                return await supabase.from(table).update(data).eq('id', data.id);

            case 'delete':
                return await supabase.from(table).delete().eq('id', data.id);

            default:
                throw new Error(`Unknown operation: ${operation}`);
        }
    }

    /**
     * Get pending sync count
     */
    async getPendingSyncCount(): Promise<number> {
        const db = await getDB();
        const pending = await db.getAllFromIndex('syncQueue', 'by-status', 'pending');
        const syncing = await db.getAllFromIndex('syncQueue', 'by-status', 'syncing');
        return pending.length + syncing.length;
    }

    /**
     * Get failed sync actions
     */
    async getFailedSyncs(): Promise<SyncAction[]> {
        const db = await getDB();
        return await db.getAllFromIndex('syncQueue', 'by-status', 'failed');
    }

    /**
     * Retry failed syncs
     */
    async retryFailedSyncs(): Promise<void> {
        const db = await getDB();
        const failed = await this.getFailedSyncs();

        for (const action of failed) {
            await db.put('syncQueue', {
                ...action,
                status: 'pending',
                retryCount: 0, // Reset retry count
                error: undefined,
            });
        }

        await this.processSyncQueue();
    }

    /**
     * Clear all completed syncs
     */
    async clearCompletedSyncs(): Promise<void> {
        const db = await getDB();
        const completed = await db.getAllFromIndex('syncQueue', 'by-status', 'completed');

        for (const action of completed) {
            await db.delete('syncQueue', action.id);
        }
    }

    /**
     * Start periodic sync
     */
    private startPeriodicSync(): void {
        // Sync every 30 seconds if online
        this.syncInterval = window.setInterval(() => {
            if (navigator.onLine) {
                this.processSyncQueue();
            }
        }, 30000);
    }

    /**
     * Stop periodic sync
     */
    stop(): void {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
    }

    /**
     * Get last sync time for an entity
     */
    async getLastSyncTime(entity: string): Promise<Date | null> {
        const timestamp = await MetadataStore.getLastSync(entity);
        return timestamp ? new Date(timestamp) : null;
    }

    /**
     * Resolve conflict between local and remote data
     * Strategy: Last write wins based on updated_at timestamp
     */
    private resolveConflict(
        local: { updated_at?: string; created_at?: string },
        remote: { updated_at?: string; created_at?: string }
    ): { updated_at?: string; created_at?: string } {
        const localTime = new Date(local.updated_at || local.created_at || 0).getTime();
        const remoteTime = new Date(remote.updated_at || remote.created_at || 0).getTime();

        // Last write wins - return whichever has the more recent timestamp
        if (remoteTime > localTime) {
            return remote;
        } else {
            return local;
        }
    }
}

// Export singleton instance
export const syncService = new DataSyncService();
