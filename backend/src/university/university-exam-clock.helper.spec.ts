import { BadRequestException } from '@nestjs/common';
import { buildExamClockProvenance } from './university-exam-clock.helper';

describe('FR-005 exam registration clock provenance', () => {
  // 2026-03-08T06:30:00Z: New York is still on EST (UTC-5) because US DST
  // starts at 2026-03-08 07:00 UTC; Nairobi is UTC+3 year-round.
  const instant = new Date('2026-03-08T06:30:00.000Z');

  it('derives the school-local wall time from the authoritative instant', () => {
    const nairobi = buildExamClockProvenance(instant, 'Africa/Nairobi');
    expect(nairobi.registered_instant).toBe(instant);
    expect(nairobi.registered_local_time.toISOString()).toBe(
      '2026-03-08T09:30:00.000Z',
    );
    expect(nairobi).toEqual(
      expect.objectContaining({
        clock_timezone: 'Africa/Nairobi',
        calendar_id: 'gregorian',
        clock_source: 'server_utc',
      }),
    );
  });

  it('applies the school timezone rules rather than UTC', () => {
    const newYork = buildExamClockProvenance(instant, 'America/New_York');
    expect(newYork.registered_local_time.toISOString()).toBe(
      '2026-03-08T01:30:00.000Z',
    );
  });

  it('refuses an invalid school timezone instead of guessing one', () => {
    expect(() => buildExamClockProvenance(instant, 'Not/AZone')).toThrow(
      BadRequestException,
    );
  });
});
