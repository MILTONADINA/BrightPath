/**
 * Minimal job shape consumed by the processors.
 *
 * Replaces BullMQ's `Job` type now that jobs are durable `job_queue` rows
 * drained by JobDrainService. The drain dispatches a plain shim
 * `{ name, data }`; the import processor additionally uses `updateProgress`,
 * which is optional and no-ops outside a live worker.
 */
export interface QueueJob<TData = unknown> {
  id?: string | number;
  name: string;
  data: TData;
  updateProgress?: (progress: number) => Promise<void> | void;
}
