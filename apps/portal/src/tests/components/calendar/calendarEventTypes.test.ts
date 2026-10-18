import { describe, expect, it } from 'vitest';
import { createDefaultEventFormData } from '@/components/calendar/calendarEventTypes';
import { localDateLabel } from '@/lib/db-calendar-date';

describe('createDefaultEventFormData', () => {
  it('seeds the picker from the tenant calendar day, not the device day', () => {
    const instant = new Date('2026-08-21T22:30:00.000Z');
    const nairobi = createDefaultEventFormData('Africa/Nairobi', instant);
    const utc = createDefaultEventFormData('UTC', instant);

    expect(localDateLabel(nairobi.start_date)).toBe('2026-08-22');
    expect(localDateLabel(nairobi.end_date)).toBe('2026-08-22');
    expect(localDateLabel(utc.start_date)).toBe('2026-08-21');
  });

  it('leaves dates unset until the tenant timezone is available', () => {
    const form = createDefaultEventFormData(undefined);
    expect(form.start_date).toBeNull();
    expect(form.end_date).toBeNull();
  });
});
