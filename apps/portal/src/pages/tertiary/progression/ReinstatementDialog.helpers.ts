import type { DeferralItem } from './progression-api';

/** One prerequisite per line; blank lines and repeats dropped. */
export function parsePrerequisites(text: string): string[] {
  return [...new Set(text.split('\n').map((line) => line.trim()).filter(Boolean))];
}

/** Only the current, approved deferral can be reinstated. */
export function canReinstate(row: DeferralItem): boolean {
  return (
    row.kind === 'DEFERRAL' &&
    row.outcome === 'APPROVED' &&
    row.state === 'DEFERRED' &&
    row.superseded_by_id === null
  );
}
