import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

/** Page size clamped to 1..100 (INV-TRUTH-022: pages never exceed 100 rows). */
export function clampListLimit(query: OnboardingListQueryDto): number {
  return Math.min(Math.max(query.limit ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
}

/**
 * Keyset continuation: skip the cursor row itself. Ordering must be
 * `created_at desc, id desc` so a page boundary never drops or repeats a row.
 */
export function cursorArgs(query: OnboardingListQueryDto): {
  cursor?: { id: string };
  skip?: number;
} {
  return callerCursorArgs(query.cursor);
}
