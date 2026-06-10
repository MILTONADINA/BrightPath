/**
 * Data Sync Service for Offline-First - Backend-First Architecture
 * 
 * Handles:
 * - Data preloading when online via backend API
 * - Queueing operations when offline
 * - Syncing when back online via backend API
 * - Conflict resolution
 */

import { getDB, OfflineCache, MetadataStore } from './indexedDB';
import { supabase } from '@/integrations/supabase/client'; // Only for auth
import { backendApi } from '@/lib/api/backendApi';
import { prodConsole } from "@/lib/production-logger";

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
    private initialized = false;
    private onlineHandler: (() => void) | null = null;

    /**
     * Initialize sync service
     */
    async initialize(): Promise<void> {
        // Guard against double-initialization
        if (this.initialized) return;
        this.initialized = true;

        // Start periodic sync check (every 30 seconds)
        this.startPeriodicSync();

        // Listen for online events
        this.onlineHandler = () => {
            // Device is online, starting sync
            this.processSyncQueue();
        };
        window.addEventListener('online', this.onlineHandler);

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
            return;
        }

        try {
            // Get user's organization via auth (appropriate use)
            const { data: user } = await supabase.auth.getUser();
            if (!user.user) {
                return;
            }

            // Get offline data bundle from backend
            const { data: offlineData } = await backendApi.get<{
                students: unknown[];
                classes: unknown[];
                subjects: unknown[];
                attendance: unknown[];
                messages: unknown[];
            }>('/offline/preload');

            if (offlineData) {
                // Save to IndexedDB
                if (offlineData.students?.length) {
                    await OfflineCache.saveMany('students', offlineData.students);
                    await MetadataStore.setLastSync('students');
                }
                if (offlineData.attendance?.length) {
                    await OfflineCache.saveMany('attendance', offlineData.attendance);
                    await MetadataStore.setLastSync('attendance');
                }
                if (offlineData.messages?.length) {
                    await OfflineCache.saveMany('messages', offlineData.messages);
                    await MetadataStore.setLastSync('messages');
                }
            }
        } catch (error) {
            prodConsole.error('Error preloading offline data:', error);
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
            return;
        }

        if (!navigator.onLine) {
            return;
        }

        this.isSyncing = true;

        try {
            const db = await getDB();
            const pendingActions = await db.getAllFromIndex('syncQueue', 'by-status', 'pending');

            for (const action of pendingActions) {
                try {
                    // Update status to syncing
                    await db.put('syncQueue', { ...action, status: 'syncing' });

                    // Execute the action via backend API
                    await this.executeAction(action);

                    // Remove from queue on success
                    await db.delete('syncQueue', action.id);
                } catch (error) {
                    prodConsole.error(`Sync failed for ${action.operation} on ${action.table}:`, error);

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
        } finally {
            this.isSyncing = false;
        }
    }

    /**
     * Execute a sync action via backend API
     */
    private async executeAction(action: SyncAction): Promise<unknown> {
        const { operation, table, data } = action;

        // Route to backend API
        switch (operation) {
            case 'create':
                return await backendApi.post(`/sync/${table}`, data);

            case 'update':
                return await backendApi.patch(`/sync/record/${table}/${data.id}`, data);

            case 'delete':
                return await backendApi.delete(`/sync/record/${table}/${data.id}`);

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
     * Stop periodic sync and clean up all resources
     */
    stop(): void {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
        if (this.onlineHandler) {
            window.removeEventListener('online', this.onlineHandler);
            this.onlineHandler = null;
        }
        this.initialized = false;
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
    private resolveConflict(local: Record<string, unknown>, remote: Record<string, unknown>): Record<string, unknown> {
        const localTime = new Date(local.updated_at as string || local.created_at as string).getTime();
        const remoteTime = new Date(remote.updated_at as string || remote.created_at as string).getTime();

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
