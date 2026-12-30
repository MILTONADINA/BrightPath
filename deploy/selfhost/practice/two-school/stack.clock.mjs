// The in-process stack's own clock. Import this FIRST: it replaces the global
// Date of this process, which the application and the in-process database (PGlite
// reads it for now() and clock_timestamp()) both use. The host clock is never
// changed. The clock is frozen between moves.
const RealDate = globalThis.Date;
let instant = RealDate.now();

class StackDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(instant);
    else super(...args);
  }
  static now() {
    return instant;
  }
}
globalThis.Date = StackDate;

export const stackClock = Object.freeze({
  read: () => instant,
  set(next) {
    if (!Number.isSafeInteger(next) || next < instant) throw new Error('STACK_CLOCK_BACKWARDS');
    instant = next;
  },
});
