import { describe, expect, it } from 'vitest';
import { deriveScheduleAxes } from '@/pages/scheduling/schedule-grid-axes';

describe('deriveScheduleAxes', () => {
  it('preserves tenant-specific times and weekend days from stored entries', () => {
    const axes = deriveScheduleAxes([
      {
        id: 'sat-early',
        day_of_week: 'saturday',
        start_time: '1970-01-01T07:20:00.000Z',
        end_time: '1970-01-01T08:00:00.000Z',
      },
      {
        id: 'mon-late',
        day_of_week: 'monday',
        start_time: '16:10',
        end_time: '16:50',
      },
    ] as never[]);

    expect(axes.days).toEqual([
      { value: 'monday', label: 'Monday' },
      { value: 'saturday', label: 'Saturday' },
    ]);
    expect(axes.slots).toEqual(['07:20-08:00', '16:10-16:50']);
  });
});
