import { AsyncLocalStorage } from 'node:async_hooks';
import type { ScheduledControlPlaneJob } from './scheduled-control-plane.catalogue';

export interface ScheduledRunProgress {
  dunning_cursor?: string | null;
  indeterminate?: boolean;
}
const execution = new AsyncLocalStorage<{
  job: ScheduledControlPlaneJob;
  progress: ScheduledRunProgress;
}>();
export function scheduledRunAdmitted(name: string): boolean {
  return execution.getStore()?.job.name === name;
}
export function scheduledRunProgress(name: string) {
  const current = execution.getStore();
  return current?.job.name === name ? current.progress : undefined;
}
export function withinScheduledRun<T>(
  job: ScheduledControlPlaneJob,
  work: () => Promise<T>,
  progress: ScheduledRunProgress = {},
): Promise<T> {
  return execution.run({ job, progress }, work);
}
