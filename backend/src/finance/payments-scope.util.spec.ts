import { buildCreatedAtRange, csv } from './payments-scope.util';

describe('buildCreatedAtRange', () => {
  it('returns undefined when no bounds are supplied', () => {
    expect(buildCreatedAtRange()).toBeUndefined();
  });

  it('extends a date-only end_date to end-of-day so the final day is INCLUDED', () => {
    // Locks the @db.Timestamptz off-by-one: `new Date("2026-03-31")` is UTC
    // midnight, which drops every payment made on 2026-03-31 after 00:00:00.
    const range = buildCreatedAtRange('2026-03-01', '2026-03-31')!;
    const lte = range.lte as Date;
    expect(lte.getUTCFullYear()).toBe(2026);
    expect(lte.getUTCMonth()).toBe(2); // March (0-indexed)
    expect(lte.getUTCDate()).toBe(31);
    expect(lte.getUTCHours()).toBe(23);
    expect(lte.getUTCMinutes()).toBe(59);
    expect(lte.getUTCSeconds()).toBe(59);
    expect(lte.getUTCMilliseconds()).toBe(999);
    // A payment at 14:30Z on the final day now falls inside the range.
    const finalDayPayment = new Date('2026-03-31T14:30:00Z');
    expect(finalDayPayment.getTime()).toBeLessThanOrEqual(lte.getTime());
    // Lower bound left untouched.
    expect((range.gte as Date).getTime()).toBe(
      new Date('2026-03-01').getTime(),
    );
  });

  it('leaves an end_date that already carries a time component untouched', () => {
    const range = buildCreatedAtRange(undefined, '2026-03-31T09:00:00Z')!;
    expect((range.lte as Date).getTime()).toBe(
      new Date('2026-03-31T09:00:00Z').getTime(),
    );
    expect(range.gte).toBeUndefined();
  });
});

describe('csv', () => {
  it('splits a comma list into an in-filter and keeps a single token as equality', () => {
    expect(csv('pending,processing')).toEqual({
      in: ['pending', 'processing'],
    });
    expect(csv('pending')).toBe('pending');
  });
});
