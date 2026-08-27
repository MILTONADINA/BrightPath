/**
 * Tests for timetable-generator.ts
 *
 * Tests the pure/synchronous utility functions (generateDefaultSlots, validateTimetable)
 * and the legacy generator. Async functions that call backendApi/supabase are tested
 * with mocks.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: null, error: null }),
    },
  },
}));

import {
  generateDefaultSlots,
  validateTimetable,
  generateTimetableLegacy,
  generateTimetable,
  saveTimetableToDatabase,
  type ScheduledSlot,
  type LegacyGenerationConfig,
  type GenerationConfig,
} from '@/lib/timetable-generator';

import { backendApi } from '@/lib/api/backendApi';
import { supabase } from '@/lib/auth/supabase-client';

const mockGet = vi.mocked(backendApi.get);

describe('timetable-generator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // generateDefaultSlots
  // ==========================================================================

  describe('generateDefaultSlots', () => {
    it('should generate slots for Monday through Friday', () => {
      const slots = generateDefaultSlots();

      const days = new Set(slots.map(s => s.dayOfWeek));
      expect(days).toEqual(new Set([1, 2, 3, 4, 5]));
    });

    it('should use default parameters', () => {
      const slots = generateDefaultSlots();

      expect(slots.length).toBeGreaterThan(0);
      // First slot should start at 08:00
      const mondaySlots = slots.filter(s => s.dayOfWeek === 1);
      expect(mondaySlots[0].startTime).toBe('08:00');
    });

    it('should respect custom start/end times', () => {
      const slots = generateDefaultSlots('09:00', '12:00');

      const mondaySlots = slots.filter(s => s.dayOfWeek === 1);
      expect(mondaySlots[0].startTime).toBe('09:00');
      // All slots should end by 12:00
      mondaySlots.forEach(s => {
        expect(s.endTime <= '12:00').toBe(true);
      });
    });

    it('should respect custom lesson duration', () => {
      const slots = generateDefaultSlots('08:00', '10:00', 60, 0);

      const mondaySlots = slots.filter(s => s.dayOfWeek === 1);
      expect(mondaySlots).toHaveLength(2); // 8-9, 9-10
      expect(mondaySlots[0].endTime).toBe('09:00');
    });

    it('should include break time between slots', () => {
      const slots = generateDefaultSlots('08:00', '10:00', 40, 10);

      const mondaySlots = slots.filter(s => s.dayOfWeek === 1);
      if (mondaySlots.length >= 2) {
        // Gap between first end and second start should be break duration
        expect(mondaySlots[1].startTime > mondaySlots[0].endTime).toBe(true);
      }
    });

    it('should generate same number of slots per day', () => {
      const slots = generateDefaultSlots();

      const countPerDay = new Map<number, number>();
      for (const slot of slots) {
        countPerDay.set(slot.dayOfWeek, (countPerDay.get(slot.dayOfWeek) || 0) + 1);
      }

      const counts = Array.from(countPerDay.values());
      expect(new Set(counts).size).toBe(1); // All days have same count
    });
  });

  // ==========================================================================
  // validateTimetable
  // ==========================================================================

  describe('validateTimetable', () => {
    it('should validate a conflict-free timetable', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
        {
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '09:40',
          assignment: { classId: 'c1', courseId: 'co2', teacherId: 't2', room: 'R102' },
        },
      ];

      const result = validateTimetable(slots);

      expect(result.valid).toBe(true);
      expect(result.conflicts).toHaveLength(0);
    });

    it('should detect teacher conflict', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c2', courseId: 'co2', teacherId: 't1', room: 'R102' },
        },
      ];

      const result = validateTimetable(slots);

      expect(result.valid).toBe(false);
      expect(result.conflicts.some(c => c.includes('Teacher conflict'))).toBe(true);
    });

    it('should detect class conflict', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
        {
          dayOfWeek: 1,
          startTime: '08:20',
          endTime: '09:00',
          assignment: { classId: 'c1', courseId: 'co2', teacherId: 't2', room: 'R102' },
        },
      ];

      const result = validateTimetable(slots);

      expect(result.valid).toBe(false);
      expect(result.conflicts.some(c => c.includes('Class conflict'))).toBe(true);
    });

    it('should detect room conflict', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
        {
          dayOfWeek: 1,
          startTime: '08:20',
          endTime: '09:00',
          assignment: { classId: 'c2', courseId: 'co2', teacherId: 't2', room: 'R101' },
        },
      ];

      const result = validateTimetable(slots);

      expect(result.valid).toBe(false);
      expect(result.conflicts.some(c => c.includes('Room conflict'))).toBe(true);
    });

    it('should not report conflicts on different days', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
        {
          dayOfWeek: 2,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
      ];

      const result = validateTimetable(slots);

      expect(result.valid).toBe(true);
    });

    it('should not flag conflict when times do not overlap', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
        },
        {
          dayOfWeek: 1,
          startTime: '08:40',
          endTime: '09:20',
          assignment: { classId: 'c1', courseId: 'co2', teacherId: 't1', room: 'R101' },
        },
      ];

      const result = validateTimetable(slots);

      expect(result.valid).toBe(true);
    });

    it('should handle empty timetable', () => {
      const result = validateTimetable([]);

      expect(result.valid).toBe(true);
      expect(result.conflicts).toHaveLength(0);
    });

    it('should skip room conflict when room is undefined', () => {
      const slots: ScheduledSlot[] = [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1' },
        },
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '08:40',
          assignment: { classId: 'c2', courseId: 'co2', teacherId: 't2' },
        },
      ];

      const result = validateTimetable(slots);

      // No room conflict (rooms undefined), but no teacher or class conflict either
      expect(result.conflicts.every(c => !c.includes('Room conflict'))).toBe(true);
    });
  });

  // ==========================================================================
  // generateTimetableLegacy
  // ==========================================================================

  describe('generateTimetableLegacy', () => {
    it('should generate a valid timetable with no conflicts', async () => {
      const config: LegacyGenerationConfig = {
        termId: 'term-1',
        classAssignments: [
          { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
          { classId: 'c1', courseId: 'co2', teacherId: 't2', room: 'R102' },
        ],
        availableSlots: [
          { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
          { dayOfWeek: 1, startTime: '09:00', endTime: '09:40' },
          { dayOfWeek: 2, startTime: '08:00', endTime: '08:40' },
        ],
      };

      const result = await generateTimetableLegacy(config);

      expect(result).toHaveLength(2);
      // Validate generated timetable
      const validation = validateTimetable(result);
      expect(validation.valid).toBe(true);
    });

    it('should throw when no valid timetable is possible', async () => {
      const config: LegacyGenerationConfig = {
        termId: 'term-1',
        classAssignments: [
          { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
          { classId: 'c1', courseId: 'co2', teacherId: 't1', room: 'R101' }, // same teacher and room
        ],
        availableSlots: [
          { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
          // Only one slot, can't fit two for same class without conflict
        ],
      };

      await expect(generateTimetableLegacy(config)).rejects.toThrow(
        'Unable to generate valid timetable'
      );
    });

    it('should respect custom constraints', async () => {
      const config: LegacyGenerationConfig = {
        termId: 'term-1',
        classAssignments: [
          { classId: 'c1', courseId: 'co1', teacherId: 't1' },
        ],
        availableSlots: [
          { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
          { dayOfWeek: 2, startTime: '08:00', endTime: '08:40' },
        ],
        constraints: [
          {
            type: 'teacher_availability',
            check: (_assignment, slot, _existing) => slot.dayOfWeek !== 1, // teacher unavailable Monday
          },
        ],
      };

      const result = await generateTimetableLegacy(config);

      expect(result[0].dayOfWeek).toBe(2);
    });

    it('should sort schedule by day and time', async () => {
      const config: LegacyGenerationConfig = {
        termId: 'term-1',
        classAssignments: [
          { classId: 'c1', courseId: 'co1', teacherId: 't1' },
          { classId: 'c2', courseId: 'co2', teacherId: 't2' },
        ],
        availableSlots: [
          { dayOfWeek: 2, startTime: '08:00', endTime: '08:40' },
          { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
          { dayOfWeek: 1, startTime: '09:00', endTime: '09:40' },
        ],
      };

      const result = await generateTimetableLegacy(config);

      // Should be sorted by day, then time
      for (let i = 1; i < result.length; i++) {
        const prev = result[i - 1];
        const curr = result[i];
        if (prev.dayOfWeek === curr.dayOfWeek) {
          expect(prev.startTime <= curr.startTime).toBe(true);
        } else {
          expect(prev.dayOfWeek < curr.dayOfWeek).toBe(true);
        }
      }
    });
  });

  // ==========================================================================
  // generateTimetable (modern API-backed)
  // ==========================================================================

  describe('generateTimetable', () => {
    it('should initialize and generate using backend data', async () => {
      mockGet.mockResolvedValue({
        data: {
          classSections: [
            { id: 'cs-1', name: '5A', program_id: 'prog-1', enrollments: [{ count: 30 }] },
          ],
          courses: [
            { id: 'co-1', name: 'Math', program_id: 'prog-1' },
          ],
          teachers: [
            { profile_id: 'teacher-1' },
          ],
          rooms: ['R101', 'R102'],
        },
      } as any);

      const config: GenerationConfig = {
        academicYearId: 'ay-1',
        termId: 'term-1',
        schoolId: 'school-1',
        startTime: '08:00',
        endTime: '10:00',
        periodDuration: 40,
        daysOfWeek: [1, 2],
        subjectHoursPerWeek: { 'co-1': 2 },
      };

      const result = await generateTimetable(config);

      expect(result).toBeDefined();
      expect(result.statistics).toBeDefined();
      expect(result.statistics.totalSlots).toBeGreaterThan(0);
    });

    it('should handle empty init data', async () => {
      mockGet.mockResolvedValue({
        data: {
          classSections: [],
          courses: [],
          teachers: [],
          rooms: [],
        },
      } as any);

      const config: GenerationConfig = {
        academicYearId: 'ay-1',
        termId: 'term-1',
        schoolId: 'school-1',
        startTime: '08:00',
        endTime: '10:00',
        periodDuration: 40,
        daysOfWeek: [1],
        subjectHoursPerWeek: {},
      };

      const result = await generateTimetable(config);

      expect(result.assignments).toHaveLength(0);
    });

    it.each([
      ['missing', null],
      ['empty', []],
    ])('keeps %s room data unassigned through generation and persistence', async (_case, rooms) => {
      mockGet.mockResolvedValue({
        data: {
          classSections: [
            { id: 'cs-1', name: '5A', program_id: 'prog-1', enrollments: [{ count: 30 }] },
          ],
          courses: [{ id: 'co-1', name: 'Math', program_id: 'prog-1' }],
          teachers: [{ profile_id: 'teacher-1' }],
          rooms,
        },
      } as any);

      const config: GenerationConfig = {
        academicYearId: 'ay-1',
        termId: 'term-1',
        schoolId: 'school-1',
        startTime: '08:00',
        endTime: '08:40',
        periodDuration: 40,
        daysOfWeek: [1],
        subjectHoursPerWeek: { 'co-1': 1 },
      };

      const generated = await generateTimetable(config);

      expect(generated.assignments).toHaveLength(1);
      expect(generated.assignments[0]?.room).toBeNull();

      const saved = await saveTimetableToDatabase(generated.assignments, 'tt-1', 'tenant-1');
      const createBody = vi.mocked(supabase.functions.invoke).mock.calls[1]?.[1]?.body;

      expect(saved.success).toBe(true);
      expect(createBody).toEqual({
        action: 'create_entries',
        entries: [expect.objectContaining({ room: null })],
      });
      expect(JSON.stringify(createBody)).not.toMatch(/R10[1-5]|LAB[12]|TBD/);
    });

    it('should throw when init data fails', async () => {
      mockGet.mockResolvedValue({ data: null } as any);

      const config: GenerationConfig = {
        academicYearId: 'ay-1',
        termId: 'term-1',
        schoolId: 'school-1',
        startTime: '08:00',
        endTime: '10:00',
        periodDuration: 40,
        daysOfWeek: [1],
        subjectHoursPerWeek: {},
      };

      await expect(generateTimetable(config)).rejects.toThrow('Failed to fetch required data');
    });
  });

  // ==========================================================================
  // saveTimetableToDatabase
  // ==========================================================================

  describe('saveTimetableToDatabase', () => {
    it('should save assignments to database', async () => {
      vi.mocked(supabase.functions.invoke).mockResolvedValue({ data: null, error: null } as any);

      const assignments = [
        {
          classSectionId: 'cs-1',
          courseId: 'co-1',
          teacherId: 't-1',
          room: 'R101',
          slot: { day: 1, startTime: '08:00', endTime: '08:40' },
        },
      ];

      const result = await saveTimetableToDatabase(assignments, 'tt-1', 'tenant-1');

      expect(result.success).toBe(true);
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(2); // delete + create
    });

    it('should handle save errors', async () => {
      vi.mocked(supabase.functions.invoke)
        .mockResolvedValueOnce({ data: null, error: null } as any) // delete OK
        .mockResolvedValueOnce({ data: null, error: new Error('Insert failed') } as any); // create fails

      const result = await saveTimetableToDatabase([], 'tt-1', 'tenant-1');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('does not create replacement entries when deleting old entries resolves an error', async () => {
      vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
        data: null,
        error: new Error('Delete failed'),
      } as any);

      const result = await saveTimetableToDatabase([], 'tt-1', 'tenant-1');

      expect(result).toEqual({ success: false, error: 'Delete failed' });
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(1);
      expect(supabase.functions.invoke).toHaveBeenCalledWith('manage-timetable', {
        body: { action: 'delete_entries', timetableId: 'tt-1' },
      });
    });

    it('should map day numbers to day names', async () => {
      vi.mocked(supabase.functions.invoke).mockResolvedValue({ data: null, error: null } as any);

      const assignments = [
        {
          classSectionId: 'cs-1',
          courseId: 'co-1',
          teacherId: 't-1',
          room: 'R101',
          slot: { day: 1, startTime: '08:00', endTime: '08:40' },
        },
      ];

      await saveTimetableToDatabase(assignments, 'tt-1', 'tenant-1');

      const createCall = vi.mocked(supabase.functions.invoke).mock.calls[1];
      const body = createCall[1]?.body;
      if (!body || typeof body !== 'object' || !('entries' in body) || !Array.isArray(body.entries)) {
        throw new Error('Expected create_entries request body');
      }
      expect(body.entries[0].day_of_week).toBe('monday');
    });
  });
});
