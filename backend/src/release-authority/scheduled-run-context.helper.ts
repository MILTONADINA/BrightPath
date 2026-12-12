import { AsyncLocalStorage } from 'node:async_hooks';
import type { ScheduledControlPlaneJob } from './scheduled-control-plane.catalogue';

const execution = new AsyncLocalStorage<ScheduledControlPlaneJob>();
export function scheduledRunAdmitted(name: string): boolean {
  return execution.getStore()?.name === name;
}
export function withinScheduledRun<T>(
  job: ScheduledControlPlaneJob,
  work: () => Promise<T>,
): Promise<T> {
  return execution.run(job, work);
}
