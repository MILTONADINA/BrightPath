/**
 * INV-TRUTH-004: a capped timetable bootstrap is partial input. The generator
 * must refuse to build a timetable from it instead of silently dropping rows.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: mockGet },
}));

import { generateTimetable } from '@/lib/timetable-generator/generator';

const config = {
  schoolId: 'school-1',
  academicYearId: 'ay-1',
  termId: 'term-1',
  startTime: '08:00',
  endTime: '15:30',
  periodDuration: 40,
  daysOfWeek: [1, 2, 3, 4, 5],
  subjectHoursPerWeek: {},
} as never;

describe('generateTimetable truncation guard (INV-TRUTH-004)', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('refuses to generate from a truncated init-data payload', async () => {
    mockGet.mockResolvedValue({
      data: {
        classSections: [],
        courses: [],
        teachers: [],
        rooms: [],
        truncated: true,
      },
    });

    await expect(generateTimetable(config)).rejects.toThrow(
      'Timetable input is incomplete',
    );
  });

  it('still generates when the payload is complete', async () => {
    mockGet.mockResolvedValue({
      data: {
        classSections: [],
        courses: [],
        teachers: [],
        rooms: [],
        truncated: false,
      },
    });

    await expect(generateTimetable(config)).resolves.toBeDefined();
  });
});
