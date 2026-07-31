import { toTimeOfDay } from './time-of-day.helper';

describe('toTimeOfDay', () => {
  it('normalizes minute precision onto the fixed UTC date', () => {
    expect(toTimeOfDay('09:05')?.toISOString()).toBe(
      '1970-01-01T09:05:00.000Z',
    );
  });

  it('preserves seconds and existing Date instances', () => {
    expect(toTimeOfDay('23:59:58')?.toISOString()).toBe(
      '1970-01-01T23:59:58.000Z',
    );
    const existing = new Date('2000-01-01T01:02:03.000Z');
    expect(toTimeOfDay(existing)).toBe(existing);
  });

  it.each([null, undefined, '', 905, 'not-a-time'])(
    'rejects malformed input %p',
    (value) => {
      expect(toTimeOfDay(value)).toBeUndefined();
    },
  );
});
