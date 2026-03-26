/**
 * Background Sync Registration
 * 
 * Registers Service Worker background sync tasks
 * for offline operations
 */

/**
 * Register background sync for a specific tag
 */
import { prodConsole } from "@/lib/production-logger";

export async function registerBackgroundSync(tag: string): Promise<boolean> {
    if (!('serviceWorker' in navigator)) {
        prodConsole.warn('Service Worker not supported');
        return false;
    }

    if (!('sync' in ServiceWorkerRegistration.prototype)) {
        prodConsole.warn('Background Sync not supported');
        return false;
    }

    try {
        const registration = await navigator.serviceWorker.ready;
        await registration.sync.register(tag);
        // Background sync registered successfully
        return true;
    } catch (error) {
        prodConsole.error('Background sync registration failed:', error);
        return false;
    }
}

/**
 * Queue attendance for background sync
 */
export async function queueAttendanceSync(attendance: Record<string, unknown>): Promise<void> {
    const { OfflineCache } = await import('./indexedDB');
    const { syncService } = await import('./sync-service');

    // Save to local cache
    await OfflineCache.save('attendance', attendance);

    // Queue for sync
    await syncService.queueAction({
        operation: 'create',
        table: 'attendance_records',
        data: attendance,
    });

    // Register background sync
    await registerBackgroundSync('attendance-sync');
}

/**
 * Queue grade for background sync
 */
export async function queueGradeSync(grade: Record<string, unknown> & { id?: string }): Promise<void> {
    const { OfflineCache } = await import('./indexedDB');
    const { syncService } = await import('./sync-service');

    await OfflineCache.save('grades', grade);

    await syncService.queueAction({
        operation: grade.id ? 'update' : 'create',
        table: 'grades',
        data: grade,
    });

    await registerBackgroundSync('grades-sync');
}

/**
 * Queue message for background sync
 */
export async function queueMessageSync(message: Record<string, unknown>): Promise<void> {
    const { OfflineCache } = await import('./indexedDB');
    const { syncService } = await import('./sync-service');

    await OfflineCache.save('messages', message);

    await syncService.queueAction({
        operation: 'create',
        table: 'messages',
        data: message,
    });

    await registerBackgroundSync('messages-sync');
}

/**
 * Check if background sync is supported
 */
export function isBackgroundSyncSupported(): boolean {
    return (
        'serviceWorker' in navigator &&
        'sync' in ServiceWorkerRegistration.prototype
    );
}

/**
 * Get list of registered sync tags
 */
export async function getRegisteredSyncTags(): Promise<string[]> {
    if (!isBackgroundSyncSupported()) {
        return [];
    }

    try {
        const registration = await navigator.serviceWorker.ready;
        return await registration.sync.getTags();
    } catch (error) {
        prodConsole.error('Error getting sync tags:', error);
        return [];
    }
}
