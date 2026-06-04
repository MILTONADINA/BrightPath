import { QUEUE_NAMES } from './queue.constants';

/**
 * Retry-delay schedule for a failed job:
 *   email → exponential (2s · 2^(n-1)); sms → fixed 5s; else → 2s.
 */
export function nextRunAfter(queue: string, attempts: number): Date {
  let delayMs: number;
  if (queue === QUEUE_NAMES.EMAIL) {
    delayMs = 2000 * Math.pow(2, Math.max(0, attempts - 1));
  } else if (queue === QUEUE_NAMES.SMS) {
    delayMs = 5000;
  } else {
    delayMs = 2000;
  }
  return new Date(Date.now() + delayMs);
}
