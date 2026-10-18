/**
 * The fake-timer config the library suites share: the clock is pinned at `now`
 * while timers, immediates and microtasks keep running for real, so concurrent
 * requests still interleave and no test waits on a faked timer.
 */
export function libraryFakeClock(now: number | Date): FakeTimersConfig {
  return {
    now,
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
    ],
  };
}
