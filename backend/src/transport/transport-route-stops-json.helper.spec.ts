import {
  MalformedStoredStopsError,
  parseStoredStops,
  stopsToJson,
} from './transport-route-stops-json.helper';
import { toDateOnly } from './transport-date-only.helper';

const stop = {
  order: 1,
  label: 'Gate',
  pickupTime: '06:30',
  dropoffTime: null,
};

describe('parseStoredStops', () => {
  it('returns well-formed stops', () => {
    expect(parseStoredStops([stop])).toEqual([stop]);
  });

  it.each([
    ['null', null],
    ['an object', { stops: [] }],
    ['a string', 'stops'],
    ['a non-object stop', [1]],
    ['a null stop', [null]],
    ['a nested array stop', [[]]],
    ['a missing order', [{ ...stop, order: undefined }]],
    ['a string order', [{ ...stop, order: '1' }]],
    ['a non-finite order', [{ ...stop, order: Number.POSITIVE_INFINITY }]],
    ['a missing label', [{ ...stop, label: undefined }]],
    ['a numeric label', [{ ...stop, label: 5 }]],
    ['a numeric pickup time', [{ ...stop, pickupTime: 630 }]],
    ['a missing dropoff time', [{ order: 1, label: 'Gate', pickupTime: null }]],
    ['one bad stop among good ones', [stop, { ...stop, label: false }]],
  ])('refuses %s with a typed error instead of coercing it', (_name, value) => {
    expect(() => parseStoredStops(value as never)).toThrow(
      MalformedStoredStopsError,
    );
  });

  it('does not carry unexpected stored fields into the stop', () => {
    expect(parseStoredStops([{ ...stop, address: '1 Main Rd' }])).toEqual([
      stop,
    ]);
  });
});

describe('stopsToJson', () => {
  it('writes only the four published fields per stop', () => {
    expect(stopsToJson([stop])).toEqual([stop]);
  });
});

describe('toDateOnly', () => {
  it('converts a date string and passes a Date through', () => {
    expect(toDateOnly('2027-03-01')?.toISOString()).toBe(
      '2027-03-01T00:00:00.000Z',
    );
    const date = new Date('2027-03-01');
    expect(toDateOnly(date)).toBe(date);
  });

  it.each([undefined, null, '', 5, { set: '2027-03-01' }])(
    'leaves %p undefined rather than guessing a date',
    (value) => {
      expect(toDateOnly(value)).toBeUndefined();
    },
  );
});
