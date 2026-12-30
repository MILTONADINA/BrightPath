import type { ProgressionFailure } from '../progression-errors';

export const WRAP_SX = { overflowWrap: 'anywhere', wordBreak: 'break-word' } as const;

/** WCAG 2.2 target size, UX_SPEC section 7: at least 48 x 48 CSS px. */
export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/** A failure on the screen's main read: a disabled operation hides the whole screen body. */
export function isScreenBlocking(failure: ProgressionFailure | null): boolean {
  return failure !== null && failure.kind !== 'conflict' && failure.kind !== 'invalid';
}
