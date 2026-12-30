// The modern (non-legacy) member of useFakeTimers' config union; only it has
// `doNotFake`, so indexing the whole union would not resolve.
type ModernFakeTimersConfig = Extract<
  NonNullable<Parameters<typeof jest.useFakeTimers>[0]>,
  { legacyFakeTimers?: false }
>;
type DoNotFake = NonNullable<ModernFakeTimersConfig['doNotFake']>;

/** Every fakeable API except `Date`, so only the wall-clock reads are pinned. */
const KEEP_REAL: DoNotFake = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
];

/**
 * Pins `new Date()` / `Date.now()` to `now` and leaves timers and microtasks
 * real, so async specs keep running. Pair with `restoreClock` in `afterAll`.
 * Time-bomb rule: a fixture date compared with the clock is derived from the
 * pinned `now`, never from a calendar literal.
 */
export function pinClock(now: Date): void {
  jest.useFakeTimers({ now, doNotFake: KEEP_REAL });
}

export function restoreClock(): void {
  jest.useRealTimers();
}
