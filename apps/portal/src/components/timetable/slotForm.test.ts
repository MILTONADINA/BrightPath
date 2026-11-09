import { describe, it, expect } from 'vitest';
import { emptySlotForm, periodNumberForStart } from './slotForm';
import { STANDARD_PERIODS } from '@/types/timetable';

describe('timetable slot form', () => {
  it('starts a new slot on Monday period 1 with every text field blank', () => {
    expect(emptySlotForm).toMatchObject({
      class_section_id: '',
      subject_id: '',
      teacher_id: '',
      day_of_week: 'monday',
      start_time: '',
      period_number: 1,
    });
  });

  it('maps a standard period start time onto its 1-based period number', () => {
    expect(periodNumberForStart(STANDARD_PERIODS[0].start_time)).toBe(1);
    expect(periodNumberForStart(STANDARD_PERIODS[2].start_time)).toBe(3);
  });

  it('falls back to period 1 for a start time that matches no standard period', () => {
    expect(periodNumberForStart('13:37')).toBe(1);
  });
});
