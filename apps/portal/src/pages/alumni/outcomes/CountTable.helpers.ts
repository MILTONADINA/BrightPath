import type { DisclosedCell } from '@/lib/api/alumni-outcomes';

export const PLATFORM_MIN_COHORT = 10;

export function hiddenText(cell: DisclosedCell, min = PLATFORM_MIN_COHORT): string {
  return cell.reason === 'COMPLEMENTARY'
    ? `Hidden (protects a group of fewer than ${min} people)`
    : `Hidden (fewer than ${min} people)`;
}
