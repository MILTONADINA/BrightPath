/**
 * In-memory records for the client rate limiters (gate [75], feature 80 FR-007).
 *
 * The client limiters are a courtesy to the user, not a control: the backend
 * throttles for real. Their records are plain counts and timestamps held in
 * module memory for the life of the tab. They are never written to browser
 * storage and never "encrypted" with a VITE_ value, which would be compiled
 * into the public bundle and protect nothing.
 */

/** Sliding-window record used by `RateLimiter` (payments, RateLimitGuard). */
export interface SlidingWindowRecord {
  requests: number[];
  lastReset: number;
}

/** Fixed-window record used by the client `rateLimiter` (useRateLimiter). */
export interface FixedWindowRecord {
  count: number;
  resetAt: number;
}

export type RateLimitRecord = SlidingWindowRecord | FixedWindowRecord;

interface Entry {
  record: RateLimitRecord;
  expiresAt: number;
}

const entries = new Map<string, Entry>();

function copy(record: RateLimitRecord): RateLimitRecord {
  return "requests" in record
    ? { requests: [...record.requests], lastReset: record.lastReset }
    : { count: record.count, resetAt: record.resetAt };
}

/** A copy of the live record, or null when absent or past its window. */
export function readRateLimitRecord(key: string): RateLimitRecord | null {
  const entry = entries.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    entries.delete(key);
    return null;
  }
  return copy(entry.record);
}

export function readSlidingWindow(key: string): SlidingWindowRecord | null {
  const record = readRateLimitRecord(key);
  return record && "requests" in record ? record : null;
}

export function readFixedWindow(key: string): FixedWindowRecord | null {
  const record = readRateLimitRecord(key);
  return record && "count" in record ? record : null;
}

export function writeRateLimitRecord(key: string, record: RateLimitRecord, ttlMs: number): void {
  entries.set(key, { record: copy(record), expiresAt: Date.now() + Math.max(0, ttlMs) });
}

export function removeRateLimitRecord(key: string): void {
  entries.delete(key);
}

export function clearRateLimitRecords(prefix: string): void {
  for (const key of [...entries.keys()]) {
    if (key.startsWith(prefix)) entries.delete(key);
  }
}
