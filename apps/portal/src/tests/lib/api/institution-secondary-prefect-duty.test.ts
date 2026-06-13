/**
 * Tests for the secondary prefect-duty body mapper (secondary-prefect-duty.ts).
 *
 * The portal PrefectDutyAssignment shape uses duty_type/time_slot; the backend
 * AssignPrefectDutyDto wants { prefect_id, duty, duty_date, shift?, notes? }.
 * mapDutyToDto bridges the two for POST /institution/secondary/prefect-duty-roster.
 */

import { describe, it, expect } from 'vitest';
import { mapDutyToDto } from '@/lib/api/institution/secondary-prefect-duty';

describe('mapDutyToDto', () => {
  it('maps duty_type -> duty and time_slot -> shift', () => {
    const result = mapDutyToDto({
      prefect_id: 'pb1',
      duty_date: '2026-04-10',
      duty_type: 'Assembly',
      time_slot: 'Morning',
      notes: 'Main gate',
      is_completed: false,
    });
    expect(result).toEqual({
      prefect_id: 'pb1',
      duty: 'Assembly',
      duty_date: '2026-04-10',
      shift: 'Morning',
      notes: 'Main gate',
    });
  });

  it('omits optional shift/notes when not supplied', () => {
    const result = mapDutyToDto({
      prefect_id: 'pb2',
      duty_date: '2026-05-01',
      duty_type: 'Library',
      is_completed: false,
    });
    expect(result.prefect_id).toBe('pb2');
    expect(result.duty).toBe('Library');
    expect(result.duty_date).toBe('2026-05-01');
    expect(result.shift).toBeUndefined();
    expect(result.notes).toBeUndefined();
  });
});
