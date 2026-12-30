// SEC-019 attack setup: independent of pinClock and Jest's fake timers.
// Installing in the test realm makes useRealTimers restore this future clock,
// not the host clock. Explicit fixture dates and real scheduling stay intact.
const NativeDate = Date;
const future = NativeDate.parse('2040-06-15T12:00:00.000Z');

globalThis.Date = new Proxy(NativeDate, {
  apply() {
    return new NativeDate(future).toString();
  },
  construct(target, args, newTarget) {
    return Reflect.construct(target, args.length ? args : [future], newTarget);
  },
  get(target, property, receiver) {
    if (property === 'now') return () => future;
    return Reflect.get(target, property, receiver);
  },
});

process.stdout.write(`SEC-019 ambient clock: ${new Date().toISOString()}\n`);
