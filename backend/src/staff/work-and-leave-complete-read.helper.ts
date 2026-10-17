import { readCompleteSet } from '../common/complete-read.helper';

/** Sentinel read: pageSize > ceiling guarantees completion or an explicit refusal. */
export function readWorkLeaveSet<T extends { id: string }>(
  subject: string,
  ceiling: number,
  fetch: (take: number) => Promise<T[]>,
): Promise<T[]> {
  return readCompleteSet(subject, fetch, { pageSize: ceiling + 1, ceiling });
}
