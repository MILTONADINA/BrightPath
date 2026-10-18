import { offlineQueue } from '@/lib/offline/offlineQueue';

export type ReportOfflineError = (error: unknown, title: string, description: string) => void;

interface QueueMaintenanceDeps {
  tenantId?: string;
  reload: () => Promise<unknown>;
  sync: () => Promise<unknown>;
  report: ReportOfflineError;
}

/** Re-queue failed operations, reload, then start a sync without awaiting it. */
export async function retryFailedOperations({ tenantId, reload, sync, report }: QueueMaintenanceDeps) {
  try {
    const failedOps = await offlineQueue.getOperationsByStatus('failed', tenantId);
    for (const op of failedOps) {
      await offlineQueue.updateOperationStatus(op.id, 'pending');
      op.retries = 0;
    }
    await reload();
    // Fire-and-forget: the retry resolves once ops are re-queued, as before.
    sync().catch((error: unknown) => report(error, 'Retry Failed', "Couldn't sync the retried operations."));
  } catch (error) {
    report(error, 'Retry Failed', "Couldn't retry the failed operations. Please try again.");
  }
}

/** Clear the tenant's queue, reporting (not throwing) a failure. */
export async function clearQueuedOperations({ tenantId, reload, report }: Omit<QueueMaintenanceDeps, 'sync'>) {
  try {
    await offlineQueue.clearAll(tenantId);
    await reload();
  } catch (error) {
    report(error, 'Clear Failed', "Couldn't clear the offline queue. Please try again.");
  }
}
