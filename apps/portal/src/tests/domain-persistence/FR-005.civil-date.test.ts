/**
 * FR-005 (BP-BLUEPRINT-0033-001 / BP-BLUEPRINT-0033-AC-001): a civil date keeps
 * its school day on devices at opposite UTC offsets and across a school DST
 * transition; instants keep explicit offsets.
 */
import { describe, expect, it } from 'vitest';
import {
  civilDateFromWire,
  civilDateLabel,
  formatSchoolInstant,
  isCivilDate,
  isOffsetInstant,
  readCivilDate,
  schoolCivilDay,
  startOfSchoolCivilDay,
} from '@/lib/domain-persistence/civil-date';
import { effectiveInstantFor, isAllowedEffectiveDate } from '@/pages/enrolment-exit/withdraw-effective';

describe('FR-005 civil dates and instants on the portal', () => {
  it('reads a stored civil date unchanged from devices at opposite UTC offsets', () => {
    for (const deviceOffset of [-720, -300, 0, 180, 840]) {
      expect(readCivilDate('2026-03-01', deviceOffset)).toBe('2026-03-01');
    }
    expect(civilDateLabel('2026-03-01')).toBe('1 March 2026');
  });

  it('reads the midnight-UTC form of a @db.Date column as the same civil day', () => {
    expect(civilDateFromWire('2026-11-10T00:00:00.000Z')).toBe('2026-11-10');
    expect(civilDateFromWire('2026-11-10T05:00:00Z')).toBeNull();
  });

  it('refuses impossible days', () => {
    expect(isCivilDate('2026-02-30')).toBe(false);
    expect(isCivilDate('2028-02-29')).toBe(true);
  });

  it('derives the school civil day from the school zone, not the device', () => {
    const instant = new Date('2026-11-09T22:30:00Z');
    expect(schoolCivilDay(instant, 'Africa/Nairobi')).toBe('2026-11-10');
    expect(schoolCivilDay(instant, 'Africa/Abidjan')).toBe('2026-11-09');
  });

  it('keeps the true first instant of a school day across a DST change', () => {
    // Europe/London moves clocks forward at 01:00 UTC on 2026-03-29 (a stable DST reference).
    const springForward = startOfSchoolCivilDay('2026-03-29', 'Europe/London');
    expect(springForward.toISOString()).toBe('2026-03-29T00:00:00.000Z');
    const afterChange = startOfSchoolCivilDay('2026-03-30', 'Europe/London');
    expect(afterChange.toISOString()).toBe('2026-03-29T23:00:00.000Z');
    expect(schoolCivilDay(afterChange, 'Europe/London')).toBe('2026-03-30');
  });

  it('writes instants with an explicit offset', () => {
    const text = formatSchoolInstant(new Date('2026-11-09T21:00:00Z'), 'Africa/Nairobi');
    expect(text).toBe('2026-11-10T00:00:00+03:00');
    expect(isOffsetInstant(text)).toBe(true);
    expect(isOffsetInstant('2026-11-10T00:00:00')).toBe(false);
  });

  it('turns a withdrawal civil date into the start of that school day with its offset', () => {
    const now = new Date('2026-11-12T09:00:00Z');
    expect(effectiveInstantFor('2026-11-10', 'Africa/Nairobi', now)).toBe('2026-11-10T00:00:00+03:00');
    expect(effectiveInstantFor('2026-11-10', 'Africa/Lagos', now)).toBe('2026-11-10T00:00:00+01:00');
  });

  it('refuses a withdrawal date after today on the school calendar', () => {
    // 22:30 UTC on the 11th is already the 12th in Nairobi.
    const now = new Date('2026-11-11T22:30:00Z');
    expect(isAllowedEffectiveDate('2026-11-12', 'Africa/Nairobi', now)).toBe(true);
    expect(isAllowedEffectiveDate('2026-11-12', 'Africa/Abidjan', now)).toBe(false);
    expect(effectiveInstantFor('2026-11-13', 'Africa/Nairobi', now)).toBeNull();
    expect(effectiveInstantFor('2026-11-10', 'Not/AZone', now)).toBeNull();
  });
});
