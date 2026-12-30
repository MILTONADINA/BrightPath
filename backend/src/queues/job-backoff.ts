import { QUEUE_NAMES } from './queue.constants';

/** Uniform [0, 1) source; injectable so tests can pin the draw. */
export type JitterRandom = () => number;

/**
 * SCALE-4 (INV-SCALE-003): "full jitter" — the actual delay is drawn uniformly
 * from [0, ceilingMs). A deterministic schedule makes every job that failed
 * together (a provider outage) retry together and hit the recovering provider
 * as one burst; spreading each retry over its whole window removes that
 * synchronisation. The ceiling still grows exactly as the declared schedule.
 */
export function fullJitterMs(
  ceilingMs: number,
  random: JitterRandom = Math.random,
): number {
  if (!(ceilingMs > 0)) return 0;
  const draw = random();
  const unit = Number.isFinite(draw) ? Math.min(Math.max(draw, 0), 1) : 1;
  return Math.floor(unit * ceilingMs);
}

/** Retry-delay ceiling: email → 2s · 2^(n-1); sms → fixed 5s; else → 2s. */
export function retryCeilingMs(queue: string, attempts: number): number {
  if (queue === QUEUE_NAMES.EMAIL)
    return 2000 * Math.pow(2, Math.max(0, attempts - 1));
  if (queue === QUEUE_NAMES.SMS) return 5000;
  return 2000;
}

/** Next run time for a failed job: full jitter over the ceiling schedule. */
export function nextRunAfter(
  queue: string,
  attempts: number,
  random: JitterRandom = Math.random,
): Date {
  return new Date(
    Date.now() + fullJitterMs(retryCeilingMs(queue, attempts), random),
  );
}
